export interface MiniProgramThemeConfig {
  primaryColor: string
  secondaryColor: string
  storeName: string
  coachLabel: string
  isDark: boolean
  bgColor: string
  surfaceColor: string
  surfaceLowColor: string
  surfaceHighColor: string
  textColor: string
  textSecondaryColor: string
  textMutedColor: string
  primaryTextColor: string
  navBgColor: string
  navBorderColor: string
  outlineColor: string
  softFillColor: string
  cardShadow: string
  heroOverlay: string
  tabBarBgColor: string
  tabBarBorderColor: string
  tabBarInactiveColor: string
  tabBarIconBgColor: string
}

type ThemeInput = Partial<MiniProgramThemeConfig> & {
  backgroundColor?: string | null
}

const DEFAULT_PRIMARY = '#d7c690'
const DEFAULT_SECONDARY = '#9f905e'

const getReadablePrimaryTextColor = (isDark: boolean, primaryColor: string, secondaryColor: string) => {
  if (isDark) return primaryColor || DEFAULT_PRIMARY
  return secondaryColor || '#7a5a24'
}

export function resolveThemeConfig(source?: ThemeInput | null): MiniProgramThemeConfig {
  const isDark = source?.isDark !== false
  const primaryColor = String(source?.primaryColor || DEFAULT_PRIMARY)
  const secondaryColor = String(source?.secondaryColor || DEFAULT_SECONDARY)
  const primaryTextColor = getReadablePrimaryTextColor(isDark, primaryColor, secondaryColor)
  const storeName = String(source?.storeName || 'TOPLEAD')
  const coachLabel = String(source?.coachLabel || '教练')

  if (isDark) {
    return {
      primaryColor,
      secondaryColor,
      storeName,
      coachLabel,
      isDark: true,
      bgColor: '#131313',
      surfaceColor: '#201f1f',
      surfaceLowColor: '#1c1b1b',
      surfaceHighColor: '#2a2a2a',
      textColor: '#e5e2e1',
      textSecondaryColor: '#cdc6b7',
      textMutedColor: '#969082',
      primaryTextColor,
      navBgColor: 'rgba(20, 19, 19, 0.88)',
      navBorderColor: 'rgba(75, 70, 59, 0.18)',
      outlineColor: 'rgba(75, 70, 59, 0.18)',
      softFillColor: 'rgba(215, 198, 144, 0.06)',
      cardShadow: '0 16rpx 64rpx rgba(0, 0, 0, 0.26)',
      heroOverlay: 'linear-gradient(to top, rgba(19, 19, 19, 0.94) 0%, rgba(19, 19, 19, 0.06) 72%)',
      tabBarBgColor: '#141313',
      tabBarBorderColor: 'rgba(75, 70, 59, 0.18)',
      tabBarInactiveColor: '#b8ad98',
      tabBarIconBgColor: '#252320',
    }
  }

  const bgColor = String(source?.backgroundColor || source?.bgColor || '#f2e6d4')

  return {
    primaryColor,
    secondaryColor,
    storeName,
    coachLabel,
    isDark: false,
    bgColor,
    surfaceColor: '#ffffff',
    surfaceLowColor: '#f5f0e8',
    surfaceHighColor: '#ede5d8',
    textColor: '#241e12',
    textSecondaryColor: '#5E4C3B',
    textMutedColor: '#8E7966',
    primaryTextColor,
    navBgColor: 'rgba(242, 230, 212, 0.95)',
    navBorderColor: 'rgba(139, 107, 78, 0.12)',
    outlineColor: 'rgba(139, 107, 78, 0.14)',
    softFillColor: 'rgba(212, 144, 60, 0.10)',
    cardShadow: '0 14rpx 40rpx rgba(122, 93, 63, 0.10)',
    heroOverlay: 'linear-gradient(to right, rgba(255,255,255,0.85) 30%, transparent 80%)',
    tabBarBgColor: 'rgba(242, 230, 212, 0.92)',
    tabBarBorderColor: 'rgba(139, 107, 78, 0.12)',
    tabBarInactiveColor: '#887765',
    tabBarIconBgColor: 'rgba(139, 107, 78, 0.08)',
  }
}
