import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Theme } from '@/types'
import { resolveThemeConfig } from '@/utils/theme-config'

const DEFAULT_THEME: Theme = {
  tenantId: 0,
  primaryColor: '#d7c690',
  secondaryColor: '#9f905e',
  logoUrl: '',
  bannerUrl: '',
  storeNameDisplay: 'TOPLEAD',
  storeName: 'TOPLEAD',
  coachLabel: '教练',
  backgroundColor: '#f2e6d4',
  listImage: '',
  isDark: false,
  mallEnabled: false,
  scheduleExportEnabled: false,
  trainingPlanEnabled: false,
  activityEnabled: false,
  courseGroupEnabled: true,
  auditStatus: 'APPROVED',
}

const CACHE_EXPIRE_TIME = 60 * 60 * 1000

function applyCssVars(theme: Theme) {
  const cfg = resolveThemeConfig(theme)

  // #ifdef H5
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.style.setProperty('--primary-color', cfg.primaryColor)
    root.style.setProperty('--secondary-color', cfg.secondaryColor)
    root.style.setProperty('--background-color', cfg.bgColor)
    root.style.setProperty('--surface-color', cfg.surfaceColor)
    root.style.setProperty('--surface-low-color', cfg.surfaceLowColor)
    root.style.setProperty('--surface-high-color', cfg.surfaceHighColor)
    root.style.setProperty('--text-color', cfg.textColor)
    root.style.setProperty('--text-secondary', cfg.textSecondaryColor)
    root.style.setProperty('--text-muted', cfg.textMutedColor)
    root.style.setProperty('--border-color', cfg.outlineColor)
    root.style.setProperty('--nav-bg-color', cfg.navBgColor)
    root.style.setProperty('--nav-border-color', cfg.navBorderColor)
    root.style.setProperty('--soft-fill-color', cfg.softFillColor)
    root.style.setProperty('--card-shadow', cfg.cardShadow)
    root.style.setProperty('--hero-overlay', cfg.heroOverlay)
    root.style.setProperty('--tabbar-bg-color', cfg.tabBarBgColor)
    root.style.setProperty('--tabbar-border-color', cfg.tabBarBorderColor)
    root.style.setProperty('--tabbar-inactive-color', cfg.tabBarInactiveColor)
    root.style.setProperty('--tabbar-icon-bg-color', cfg.tabBarIconBgColor)
  }
  // #endif

  try {
    uni.setNavigationBarColor({
      frontColor: cfg.isDark ? '#ffffff' : '#000000',
      backgroundColor: cfg.isDark ? '#131313' : '#FFFCF8',
      animation: {
        duration: 200,
        timingFunc: 'easeIn',
      },
    })
  } catch (error) {
    console.error('setNavigationBarColor failed', error)
  }
}

export const useThemeStore = defineStore('theme', () => {
  const themeConfig = ref<Theme>(DEFAULT_THEME)
  const lastFetchTime = ref(0)

  const restoreFromStorage = () => {
    try {
      const cachedTheme = uni.getStorageSync('themeConfig')
      const cachedTime = Number(uni.getStorageSync('themeLastFetchTime') || 0)

      if (cachedTheme) {
        themeConfig.value = {
          ...DEFAULT_THEME,
          ...(typeof cachedTheme === 'string' ? JSON.parse(cachedTheme) : cachedTheme),
        }
      }

      if (cachedTime) {
        lastFetchTime.value = cachedTime
      }
    } catch (error) {
      console.error('restore theme from storage failed', error)
    }
  }

  const getTheme = async (forceRefresh = false): Promise<Theme> => {
    const now = Date.now()
    if (!forceRefresh && lastFetchTime.value && now - lastFetchTime.value < CACHE_EXPIRE_TIME) {
      return themeConfig.value
    }

    restoreFromStorage()
    return themeConfig.value
  }

  const setTheme = (theme: Partial<Theme>) => {
    themeConfig.value = {
      ...DEFAULT_THEME,
      ...themeConfig.value,
      ...theme,
    }
    lastFetchTime.value = Date.now()

    try {
      uni.setStorageSync('themeConfig', themeConfig.value)
      uni.setStorageSync('themeLastFetchTime', lastFetchTime.value)
    } catch (error) {
      console.error('persist theme failed', error)
    }
  }

  const applyTheme = (theme: Partial<Theme>) => {
    setTheme(theme)
    applyCssVars(themeConfig.value)
  }

  const clearCache = () => {
    themeConfig.value = DEFAULT_THEME
    lastFetchTime.value = 0

    try {
      uni.removeStorageSync('themeConfig')
      uni.removeStorageSync('themeLastFetchTime')
    } catch (error) {
      console.error('clear theme cache failed', error)
    }
  }

  restoreFromStorage()
  applyCssVars(themeConfig.value)

  return {
    themeConfig,
    lastFetchTime,
    getTheme,
    setTheme,
    applyTheme,
    clearCache,
    restoreFromStorage,
  }
})
