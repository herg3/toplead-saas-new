<template>
  <view class="custom-tab-bar" :style="tabBarStyle">
    <view
      v-for="(tab, index) in tabs"
      :key="tab.page"
      class="tab-item"
      @tap="switchTo(index)"
    >
      <view class="tab-pill" :class="{ 'tab-pill--active': selected === index }" :style="selected === index ? activeStyle : undefined">
        <image :src="getIconSrc(tab.icon, selected === index)" class="tab-icon" mode="aspectFit" />
        <text class="tab-label" :class="{ 'tab-label--active': selected === index }">{{ tab.label }}</text>
      </view>
    </view>
  </view>
</template>

<script>
import { resolveThemeConfig } from '@/utils/theme-config'

export default {
  name: 'CustomTabBar',
  data() {
    return {
      selected: 0,
      theme: resolveThemeConfig(),
      tabs: [
        { page: 'pages/user/home/index', icon: 'home', label: 'Home' },
        { page: 'pages/user/course-list/index', icon: 'courses', label: 'Courses' },
        { page: 'pages/user/my-bookings/index', icon: 'booking', label: 'Booking' },
        { page: 'pages/user/profile/index', icon: 'profile', label: 'Profile' },
      ],
    }
  },
  computed: {
    tabBarStyle() {
      return {
        backgroundColor: this.withAlpha(this.theme.tabBarBgColor, this.theme.isDark ? 0.94 : 0.9),
        borderColor: this.theme.tabBarBorderColor,
      }
    },
    activeStyle() {
      return {
        background: `linear-gradient(135deg, ${this.theme.primaryColor} 0%, ${this.theme.secondaryColor} 100%)`,
        boxShadow: `0 10rpx 24rpx ${this.withAlpha(this.theme.primaryColor, 0.24)}`,
      }
    },
  },
  methods: {
    init(selected) {
      this.selected = selected ?? 0
      this.loadTheme()
    },
    loadTheme() {
      try {
        const raw = uni.getStorageSync('themeConfig')
        if (raw) {
          this.theme = resolveThemeConfig(typeof raw === 'string' ? JSON.parse(raw) : raw)
        }
      } catch (error) {}
    },
    switchTo(index) {
      if (this.selected === index) return
      this.selected = index
      uni.switchTab({ url: `/${this.tabs[index].page}` })
    },
    withAlpha(color, alpha) {
      const raw = String(color || '').trim()
      if (!raw.startsWith('#')) return raw
      let hex = raw.slice(1)
      if (hex.length === 3) {
        hex = hex.split('').map((char) => char + char).join('')
      }
      if (hex.length !== 6) return raw
      const red = parseInt(hex.slice(0, 2), 16)
      const green = parseInt(hex.slice(2, 4), 16)
      const blue = parseInt(hex.slice(4, 6), 16)
      return `rgba(${red}, ${green}, ${blue}, ${alpha})`
    },
    getIconSrc(name, active) {
      const color = active ? '#221b13' : this.theme.tabBarInactiveColor
      const icons = {
        home: active
          ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>`
          : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
        courses: active
          ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M20.5 5.5l-3-3L11 9.01 4.5 2.5l-2 2 6.5 6.5-6.5 6.5 2 2 6.5-6.5 6.5 6.5 2-2-6.5-6.5 6.5-6.5z"/></svg>`
          : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M6.5 6.5l11 11M15.5 5.5l3 3M5.5 15.5l3 3"/></svg>`,
        booking: active
          ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10z"/></svg>`
          : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
        profile: active
          ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`
          : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
      }
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(icons[name] || '')}`
    },
  },
  mounted() {
    this.loadTheme()
  },
  pageLifetimes: {
    show() {
      this.loadTheme()
    },
  },
}
</script>

<style>
.custom-tab-bar {
  position: fixed;
  left: 24rpx;
  right: 24rpx;
  bottom: calc(18rpx + env(safe-area-inset-bottom, 0px));
  z-index: 9999;
  height: 112rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10rpx 12rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.08);
  border-radius: 999rpx;
  backdrop-filter: blur(24rpx);
  -webkit-backdrop-filter: blur(24rpx);
}

.tab-item {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tab-pill {
  width: 100%;
  max-width: 150rpx;
  height: 86rpx;
  border-radius: 999rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
}

.tab-pill--active {
  background: linear-gradient(135deg, #d7c690 0%, #9f905e 100%);
}

.tab-icon {
  width: 34rpx;
  height: 34rpx;
}

.tab-label {
  font-size: 20rpx;
  font-weight: 700;
  color: #8b846f;
  line-height: 1;
}

.tab-label--active {
  color: #221b13;
}
</style>

