<template>
  <view class="page" :style="pageStyle">
    <BrandHeader />

    <LoadingSpinner v-if="loading" text="加载中..." />

    <scroll-view
      v-else
      scroll-y
      class="page__scroll"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view class="page__inner">
        <!-- 教练信息卡片 -->
        <view
          class="page__profile-card"
          :style="{ background: `linear-gradient(135deg, ${tc.primaryColor}24, ${tc.secondaryColor}0A) , ${tc.surfaceColor}`, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
          @click="goEditProfile"
        >
          <RemoteImage
            :src="coachInfo.avatar"
            mode="aspectFill"
            class="page__avatar"
            fallback="/static/avatar-default.png"
          />
          <view class="page__profile-body">
            <text class="page__name" :style="{ color: tc.textColor }">{{ coachInfo.name || '教练' }}</text>
            <text class="page__specialty" :style="{ color: tc.textSecondaryColor }">{{ coachInfo.specialty || '暂无擅长领域' }}</text>
          </view>
          <text class="page__edit-arrow" :style="{ color: tc.textMutedColor }">›</text>
        </view>

        <!-- 数据概览 -->
        <view class="page__stats">
          <view
            class="page__stat"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
          >
            <text class="page__stat-value" :style="{ color: tc.primaryTextColor }">{{ stats.totalCourses || 0 }}</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">总课程数</text>
          </view>
          <view
            class="page__stat"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
          >
            <text class="page__stat-value" :style="{ color: tc.primaryTextColor }">{{ stats.totalStudents || 0 }}</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">总学员数</text>
          </view>
          <view
            class="page__stat"
            :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
          >
            <text class="page__stat-value" :style="{ color: tc.primaryTextColor }">{{ stats.totalEarnings || 0 }}</text>
            <text class="page__stat-label" :style="{ color: tc.textMutedColor }">总收入(元)</text>
          </view>
        </view>

        <!-- 功能菜单 -->
        <view
          class="page__menu"
          :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }"
        >
          <view
            v-for="(item, idx) in menuItems"
            :key="item.key"
            class="page__menu-item"
            :style="idx > 0 ? { borderTop: `1rpx solid ${tc.outlineColor}` } : {}"
            @click="handleMenuClick(item.key)"
          >
            <view class="page__menu-left">
              <view class="page__menu-icon-wrap" :style="{ background: tc.softFillColor }">
                <AppIcon :name="item.icon" :size="36" :color="tc.primaryTextColor" />
              </view>
              <text class="page__menu-title" :style="{ color: tc.textColor }">{{ item.title }}</text>
            </view>
            <text class="page__menu-arrow" :style="{ color: tc.textMutedColor }">›</text>
          </view>
        </view>

        <!-- 联系客服 + 退出 -->
        <view class="page__actions">
          <ThemeButton type="default" size="large" block @click="contactService">
            联系客服
          </ThemeButton>
        </view>

        <view class="page__actions">
          <ThemeButton type="default" size="large" block @click="handleLogout">
            退出登录
          </ThemeButton>
        </view>
      </view>
    </scroll-view>

    <CustomTabBar mode="coach" current="/pages/coach/profile/index" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { usePageTheme } from '@/utils/page-theme'
import { coachPageGuard } from '@/utils/coach-auth'
import { getCoachProfile, getCoachStats } from '@/services/coach-service'
import { logout } from '@/services/auth-service'
import type { CoachProfile, CoachStats } from '@/types/coach'
import BrandHeader from '@/components/brand-header.vue'
import LoadingSpinner from '@/components/loading-spinner.vue'
import ThemeButton from '@/components/theme-button.vue'
import AppIcon from '@/components/AppIcon.vue'
import RemoteImage from '@/components/remote-image.vue'
import CustomTabBar from '@/components/CustomTabBar/index.vue'

const { tc, pageStyle } = usePageTheme()

const menuItems = [
  { key: 'edit-profile', icon: 'profile', title: '编辑资料' },
  { key: 'schedule-settings', icon: 'courses', title: '排班设置' },
  { key: 'earnings', icon: 'wallet', title: '我的收入' },
  { key: 'verify-history', icon: 'list', title: '核销历史' },
  { key: 'settings', icon: 'settings', title: '设置' },
]

const loading = ref(false)
const refreshing = ref(false)

const coachInfo = ref<CoachProfile>({
  id: '',
  name: '',
  avatar: '',
  specialty: '',
  introduction: '',
  availableTimeSlots: [],
})

const stats = ref<CoachStats>({
  totalCourses: 0,
  totalStudents: 0,
  totalEarnings: 0,
  todayCourses: 0,
  weekCourses: 0,
  monthCourses: 0,
})

const loadCoachProfile = async () => {
  loading.value = true
  try {
    const [profile, statsData] = await Promise.all([getCoachProfile(), getCoachStats()])
    coachInfo.value = profile
    stats.value = statsData
  } catch (error) {
    console.error('加载教练资料失败:', error)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const onRefresh = () => {
  refreshing.value = true
  loadCoachProfile()
}

const goEditProfile = () => {
  uni.navigateTo({ url: '/pages/coach/profile-edit/index' })
}

const handleMenuClick = (key: string) => {
  const map: Record<string, string> = {
    'edit-profile': '/pages/coach/profile-edit/index',
    'schedule-settings': '/pages/coach/schedule/index',
    earnings: '/pages/coach/earnings/index',
    'verify-history': '/pages/coach/workbench/index',
    settings: '/pages/coach/workbench/index',
  }
  const url = map[key]
  if (url) uni.navigateTo({ url })
}

const contactService = () => {
  uni.showModal({
    title: '联系客服',
    content: '客服电话：400-123-4567\n工作时间：9:00-18:00',
    showCancel: false,
  })
}

const handleLogout = () => {
  uni.showModal({
    title: '退出登录',
    content: '确定要退出登录吗？',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await logout()
        uni.showToast({ title: '已退出登录', icon: 'success' })
        setTimeout(() => {
          uni.reLaunch({ url: '/pages/common/login/login' })
        }, 1500)
      } catch (error) {
        uni.showToast({ title: '退出失败', icon: 'none' })
      }
    },
  })
}

onShow(() => {
  if (!coachPageGuard()) return
  loadCoachProfile()
})
</script>

<style lang="scss" scoped>
.page {
  height: 100vh;
  overflow: hidden;

  &__scroll {
    height: 100vh;
  }

  &__inner {
    padding: calc(172rpx + env(safe-area-inset-top, 0px)) 24rpx calc(160rpx + env(safe-area-inset-bottom));
  }

  /* 教练卡片 */
  &__profile-card {
    display: flex;
    align-items: center;
    gap: 22rpx;
    padding: 28rpx 24rpx;
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    margin-bottom: 22rpx;

    &:active {
      opacity: 0.7;
    }
  }

  &__avatar {
    width: 120rpx;
    height: 120rpx;
    border-radius: 28rpx;
    flex-shrink: 0;
  }

  &__profile-body {
    flex: 1;
    min-width: 0;
  }

  &__name {
    display: block;
    font-size: 36rpx;
    font-weight: 900;
  }

  &__specialty {
    display: block;
    margin-top: 10rpx;
    font-size: 24rpx;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__edit-arrow {
    font-size: 40rpx;
    flex-shrink: 0;
  }

  /* 数据概览 */
  &__stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16rpx;
    margin-bottom: 22rpx;
  }

  &__stat {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    padding: 24rpx 18rpx;
    text-align: center;
  }

  &__stat-value {
    display: block;
    font-size: 42rpx;
    font-weight: 900;
  }

  &__stat-label {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
  }

  /* 功能菜单 */
  &__menu {
    border: 1rpx solid transparent;
    border-radius: 28rpx;
    overflow: hidden;
    margin-bottom: 22rpx;
  }

  &__menu-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 28rpx 24rpx;

    &:active {
      opacity: 0.85;
    }
  }

  &__menu-left {
    display: flex;
    align-items: center;
    gap: 18rpx;
  }

  &__menu-icon-wrap {
    width: 64rpx;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 16rpx;
  }

  &__menu-title {
    font-size: 28rpx;
    font-weight: 600;
  }

  &__menu-arrow {
    font-size: 40rpx;
  }

  &__actions {
    margin-bottom: 16rpx;
  }
}
</style>
