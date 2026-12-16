import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useThemeStore } from '@/store/theme'
import { resolveThemeConfig } from '@/utils/theme-config'

function withAlpha(color: string, alpha: number) {
  const normalized = String(color || '').trim()
  if (normalized.startsWith('rgba(') || normalized.startsWith('rgb(')) return normalized
  if (!normalized.startsWith('#')) return normalized

  let hex = normalized.slice(1)
  if (hex.length === 3) {
    hex = hex.split('').map((char) => char + char).join('')
  }
  if (hex.length !== 6) return normalized

  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function getReadableTextColor(color: string) {
  const normalized = String(color || '').trim()
  if (!normalized.startsWith('#')) return '#221b13'

  let hex = normalized.slice(1)
  if (hex.length === 3) {
    hex = hex.split('').map((char) => char + char).join('')
  }
  if (hex.length !== 6) return '#221b13'

  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255
  return luminance > 0.62 ? '#221b13' : '#fff8ef'
}

export function usePageTheme() {
  const themeStore = useThemeStore()
  const { themeConfig } = storeToRefs(themeStore)
  const tc = computed(() => resolveThemeConfig(themeConfig.value as any))

  const pageStyle = computed(() => ({
    background: tc.value.bgColor,
    color: tc.value.textColor,
    '--primary-color': tc.value.primaryColor,
    '--secondary-color': tc.value.secondaryColor,
    '--primary-soft-color': withAlpha(tc.value.primaryColor, tc.value.isDark ? 0.14 : 0.12),
    '--primary-faint-color': withAlpha(tc.value.primaryColor, tc.value.isDark ? 0.08 : 0.08),
    '--secondary-soft-color': withAlpha(tc.value.secondaryColor, tc.value.isDark ? 0.12 : 0.08),
    '--button-on-primary': getReadableTextColor(tc.value.primaryColor),
    '--background-color': tc.value.bgColor,
    '--surface-color': tc.value.surfaceColor,
    '--surface-low-color': tc.value.surfaceLowColor,
    '--surface-high-color': tc.value.surfaceHighColor,
    '--text-color': tc.value.textColor,
    '--text-secondary': tc.value.textSecondaryColor,
    '--text-muted': tc.value.textMutedColor,
    '--border-color': tc.value.outlineColor,
    '--nav-bg-color': tc.value.navBgColor,
    '--nav-border-color': tc.value.navBorderColor,
    '--soft-fill-color': tc.value.softFillColor,
    '--card-shadow': tc.value.cardShadow,
    '--success-color': '#79ba8f',
    '--error-color': '#db7e72',
  }))

  return {
    themeStore,
    themeConfig,
    tc,
    pageStyle,
  }
}
