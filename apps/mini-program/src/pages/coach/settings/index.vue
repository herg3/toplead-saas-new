<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="设置" />

    <!-- 加载状态 -->
    <LoadingSpinner v-if="loading" text="加载中..." />

    <!-- 内容 -->
    <scroll-view v-else scroll-y class="page__scroll">
      <!-- 通知设置 -->
      <view class="page__group">
        <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', marginBottom: '16rpx', padding: '0 16rpx' }">通知设置</text>
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__item" :style="{ borderColor: tc.outlineColor }">
            <view class="page__item-left">
              <view class="page__item-icon" :style="{ background: `${tc.primaryColor}1A` }">
                <AppIcon name="bell" :size="36" :color="tc.primaryColor" />
              </view>
              <view class="page__item-info">
                <text :style="{ color: tc.textColor, fontSize: '28rpx' }">预约提醒</text>
                <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">学员预约课程时通知</text>
              </view>
            </view>
            <switch
              :checked="settings.bookingNotification"
              :color="tc.primaryColor"
              @change="onBookingNotificationChange"
            />
          </view>

          <view class="page__item" :style="{ borderColor: tc.outlineColor }">
            <view class="page__item-left">
              <view class="page__item-icon" :style="{ background: `${tc.primaryColor}1A` }">
                <AppIcon name="calendar" :size="36" :color="tc.primaryColor" />
              </view>
              <view class="page__item-info">
                <text :style="{ color: tc.textColor, fontSize: '28rpx' }">排课通知</text>
                <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">课程开始前提醒</text>
              </view>
            </view>
            <switch
              :checked="settings.scheduleNotification"
              :color="tc.primaryColor"
              @change="onScheduleNotificationChange"
            />
          </view>
        </view>
      </view>

      <!-- 隐私设置 -->
      <view class="page__group">
        <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', marginBottom: '16rpx', padding: '0 16rpx' }">隐私设置</text>
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__item" :style="{ borderColor: tc.outlineColor }">
            <view class="page__item-left">
              <view class="page__item-icon" :style="{ background: `${tc.primaryColor}1A` }">
                <AppIcon name="eye" :size="36" :color="tc.primaryColor" />
              </view>
              <view class="page__item-info">
                <text :style="{ color: tc.textColor, fontSize: '28rpx' }">公开个人信息</text>
                <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">允许学员查看个人资料</text>
              </view>
            </view>
            <switch
              :checked="settings.publicProfile"
              :color="tc.primaryColor"
              @change="onPublicProfileChange"
            />
          </view>
        </view>
      </view>

      <!-- 其他设置 -->
      <view class="page__group">
        <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx', display: 'block', marginBottom: '16rpx', padding: '0 16rpx' }">其他</text>
        <view class="page__card" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__item page__item--tap" :style="{ borderColor: tc.outlineColor }" @click="clearCache">
            <view class="page__item-left">
              <view class="page__item-icon" :style="{ background: `${tc.primaryColor}1A` }">
                <AppIcon name="trash" :size="36" :color="tc.primaryColor" />
              </view>
              <view class="page__item-info">
                <text :style="{ color: tc.textColor, fontSize: '28rpx' }">清除缓存</text>
                <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">{{ cacheSize }}</text>
              </view>
            </view>
            <AppIcon name="chevron-right" :size="32" :color="tc.textSecondaryColor" />
          </view>

          <view class="page__item page__item--tap" :style="{ borderColor: tc.outlineColor }" @click="goAbout">
            <view class="page__item-left">
              <view class="page__item-icon" :style="{ background: `${tc.primaryColor}1A` }">
                <AppIcon name="info" :size="36" :color="tc.primaryColor" />
              </view>
              <view class="page__item-info">
                <text :style="{ color: tc.textColor, fontSize: '28rpx' }">关于我们</text>
                <text :style="{ color: tc.textSecondaryColor, fontSize: '24rpx' }">版本 1.0.0</text>
              </view>
            </view>
            <AppIcon name="chevron-right" :size="32" :color="tc.textSecondaryColor" />
          </view>
        </view>
      </view>

      <view class="page__safe-bottom"></view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getSettings, updateSettings } from '@/services/coach-service'
import type { CoachSettings } from '@/types/coach'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import AppIcon from '@/components/AppIcon.vue'

const { tc, pageStyle } = usePageTheme()

const loading = ref(false)

const settings = ref<CoachSettings>({
  bookingNotification: true,
  scheduleNotification: true,
  publicProfile: true,
})

const cacheSize = ref('0 KB')

const calculateCacheSize = () => {
  try {
    const storage = uni.getStorageInfoSync()
    const size = storage.currentSize
    cacheSize.value = size < 1024 ? `${size} KB` : `${(size / 1024).toFixed(2)} MB`
  } catch (error) {
    console.error('计算缓存大小失败:', error)
    cacheSize.value = '未知'
  }
}

const loadSettings = async () => {
  loading.value = true
  try {
    const data = await getSettings()
    settings.value = data
    calculateCacheSize()
  } catch (error) {
    console.error('加载设置失败:', error)
    uni.showToast({ title: '加载失败，请重试', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const saveSettings = async () => {
  try {
    await updateSettings(settings.value)
  } catch (error) {
    console.error('保存设置失败:', error)
    uni.showToast({ title: '保存失败，请重试', icon: 'none' })
  }
}

const onBookingNotificationChange = (e: any) => {
  settings.value.bookingNotification = e.detail.value
  saveSettings()
}

const onScheduleNotificationChange = (e: any) => {
  settings.value.scheduleNotification = e.detail.value
  saveSettings()
}

const onPublicProfileChange = (e: any) => {
  settings.value.publicProfile = e.detail.value
  saveSettings()
}

const clearCache = () => {
  uni.showModal({
    title: '清除缓存',
    content: '确定要清除所有缓存数据吗？',
    success: (res) => {
      if (res.confirm) {
        try {
          const token = uni.getStorageSync('token')
          const userInfo = uni.getStorageSync('userInfo')
          const settingsData = uni.getStorageSync('settings')
          uni.clearStorageSync()
          if (token) uni.setStorageSync('token', token)
          if (userInfo) uni.setStorageSync('userInfo', userInfo)
          if (settingsData) uni.setStorageSync('settings', settingsData)
          calculateCacheSize()
          uni.showToast({ title: '清除成功', icon: 'success' })
        } catch (error) {
          console.error('清除缓存失败:', error)
          uni.showToast({ title: '清除失败，请重试', icon: 'none' })
        }
      }
    },
  })
}

const goAbout = () => { uni.navigateTo({ url: '/pages/user/about/index' }) }

onShow(() => {
  if (!coachPageGuard()) return
  loadSettings()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;

  &__scroll {
    height: 100vh;
    padding: 132rpx 24rpx 24rpx;
  }

  &__group {
    margin-bottom: 32rpx;
  }

  &__card {
    border-radius: 28rpx;
    border: 1rpx solid;
    overflow: hidden;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 32rpx;
    border-bottom: 1rpx solid;

    &:last-child {
      border-bottom: none;
    }

    &--tap:active {
      opacity: 0.7;
    }
  }

  &__item-left {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 24rpx;
  }

  &__item-icon {
    width: 72rpx;
    height: 72rpx;
    border-radius: 20rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__item-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
  }

  &__safe-bottom {
    height: 80rpx;
  }
}
</style>
