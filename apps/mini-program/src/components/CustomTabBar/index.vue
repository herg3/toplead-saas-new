<template>
  <view class="custom-tab-bar" :style="tabBarStyle">
    <view
      v-for="(tab, i) in tabs"
      :key="tab.page"
      class="tab-item"
      @tap="navigate(tab, i)"
    >
      <view
        class="tab-pill"
        :class="{ 'tab-pill-active': activeIndex === i }"
        :style="activeIndex === i ? activePillStyle : undefined"
      >
        <view class="icon-card">
          <image
            :src="getIconSrc(tab.icon, activeIndex === i)"
            class="tab-icon"
            mode="aspectFit"
          />
        </view>
        <text class="tab-label" :class="{ 'tab-label-active': activeIndex === i }">
          {{ tab.label }}
        </text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { resolveThemeConfig } from '@/utils/theme-config'

type TabMode = 'user' | 'coach'
type TabItem = { page: string; icon: string; label: string }

const props = withDefaults(defineProps<{ current: string; mode?: TabMode }>(), {
  mode: 'user',
})

const userTabs: TabItem[] = [
  { page: '/pages/user/home/index',         icon: 'home',    label: '首页' },
  { page: '/pages/user/course-list/index',  icon: 'courses', label: '课程' },
  { page: '/pages/user/my-bookings/index',  icon: 'booking', label: '预约' },
  { page: '/pages/user/profile/index',      icon: 'profile', label: '我的' },
]

const coachTabs: TabItem[] = [
  { page: '/pages/coach/workbench/index', icon: 'scan',     label: '工作台' },
  { page: '/pages/coach/schedule/index',  icon: 'calendar', label: '课表' },
  { page: '/pages/coach/students/index',  icon: 'group',    label: '学员' },
  { page: '/pages/coach/profile/index',   icon: 'coach',    label: '教练' },
]

const tabs = computed(() => (props.mode === 'coach' ? coachTabs : userTabs))

const resolveActiveIndex = () => {
  const index = tabs.value.findIndex(t => t.page === props.current)
  return index >= 0 ? index : 0
}

const activeIndex = ref(resolveActiveIndex())

// 主题配色
const isDark = ref(true)
const primaryColor = ref('#c4b577')
const secondaryColor = ref('#9f905e')
const tabBarBgColor = ref('#141313')
const tabBarBorderColor = ref('rgba(75,70,59,0.18)')
const tabBarInactiveColor = ref('#6e6858')

const tabBarStyle = computed(() => ({
  backgroundColor: hexToRgba(tabBarBgColor.value, isDark.value ? 0.84 : 0.9),
  border: `1rpx solid ${tabBarBorderColor.value}`,
  boxShadow: '0 10rpx 28rpx rgba(122, 93, 63, 0.10)',
}))

const activePillStyle = computed(() => ({
  background: `linear-gradient(135deg, ${primaryColor.value} 0%, ${secondaryColor.value} 100%)`,
  boxShadow: `${hexToRgba(primaryColor.value, 0.20)} 0 8rpx 18rpx`,
}))

const loadTheme = () => {
  try {
    const raw = uni.getStorageSync('themeConfig')
    if (raw) {
      const cfg = resolveThemeConfig(typeof raw === 'string' ? JSON.parse(raw) : raw)
      isDark.value = cfg.isDark
      primaryColor.value = cfg.primaryColor || '#ddb173'
      secondaryColor.value = cfg.secondaryColor || cfg.primaryColor || '#cf9955'
      tabBarBgColor.value = cfg.tabBarBgColor || '#FFFCF8'
      tabBarBorderColor.value = cfg.tabBarBorderColor || 'rgba(236, 226, 213, 0.92)'
      tabBarInactiveColor.value = cfg.tabBarInactiveColor || '#887765'
    }
  } catch (e) {}
}

const navigate = (tab: TabItem, i: number) => {
  if (activeIndex.value === i) return  // 已在当前tab，避免重复跳转
  if (props.mode === 'coach') {
    uni.reLaunch({ url: tab.page })
    return
  }
  uni.switchTab({ url: tab.page })
}

const init = (index: number) => {
  activeIndex.value = index
  loadTheme()
}

const hexToRgba = (color: string, alpha: number) => {
  const raw = String(color || '').trim()
  if (raw.startsWith('rgba(') || raw.startsWith('rgb(')) return raw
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
}

const getIconSrc = (name: string, active: boolean): string => {
  const color = active ? '#ffffff' : tabBarInactiveColor.value
  const icons: Record<string, string> = {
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
    scan: active
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M3 7V5a2 2 0 0 1 2-2h3v4H3zm13-4h3a2 2 0 0 1 2 2v2h-5V3zM3 17h5v4H5a2 2 0 0 1-2-2v-2zm13 0h5v2a2 2 0 0 1-2 2h-3v-4zM4 11h16v2H4v-2z"/></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="3" y1="12" x2="21" y2="12"/></svg>`,
    calendar: active
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10z"/></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    group: active
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3.3 0-6 1.7-6 3.8V20h12v-3.2C15 14.7 12.3 13 9 13zm7.5-1c2.5 0 4.5 1.3 4.5 3v3h-4v-1.2c0-1.4-.7-2.7-1.9-3.8.5-.6.9-1 1.4-1zM16 4a3 3 0 0 1 0 6c-.4 0-.8-.1-1.1-.2a5.9 5.9 0 0 0 0-5.6c.3-.1.7-.2 1.1-.2z"/></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    coach: active
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M12 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4zm-7 8c.4-3.1 3.4-5 7-5s6.6 1.9 7 5H5zM19 5h2v4h-2V5zm-2 1h6v2h-6V6z"/></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><path d="M20 21v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1"/><circle cx="12" cy="8" r="4"/><path d="M19 5h2v4h-2z"/><path d="M17 7h6"/></svg>`,
  }
  const svg = icons[name]
  if (!svg) return ''
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

defineExpose({ init })

const resetActive = () => {
  activeIndex.value = resolveActiveIndex()
}

watch(() => props.current, () => {
  resetActive()
})

onMounted(() => {
  loadTheme()
  resetActive()
})

onShow(() => {
  loadTheme()
  resetActive()
})
</script>

<style>
.custom-tab-bar {
  position: fixed;
  left: 46rpx;
  right: 46rpx;
  bottom: calc(8rpx + env(safe-area-inset-bottom, 0px));
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 16rpx;
  height: 114rpx;
  box-sizing: border-box;
  border-radius: 999rpx;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  transition: background-color 0.3s, box-shadow 0.3s;
}
.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}
.tab-pill {
  min-width: 124rpx;
  height: 84rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  transition: all 0.22s ease;
}
.tab-pill-active {
  background: linear-gradient(135deg, #ddb173 0%, #cf9955 100%);
}
.icon-card {
  width: 40rpx;
  height: 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tab-icon {
  width: 32rpx;
  height: 32rpx;
}
.tab-label {
  font-size: 21rpx;
  font-weight: 700;
  color: #887765;
  line-height: 1;
  transition: color 0.25s;
}
.tab-label-active {
  color: #fffdf8;
}
</style>
