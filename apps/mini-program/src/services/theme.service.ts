import { get } from '@/utils/request'
import { API } from './api'
import { useThemeStore } from '@/store/theme'
import type { Theme } from '@/types'

function normalizeTheme(payload: any, tenantId = 0): Theme {
  return {
    tenantId: Number(payload?.tenantId || tenantId || 0),
    primaryColor: String(payload?.primaryColor || '#d7c690'),
    secondaryColor: String(payload?.secondaryColor || '#9f905e'),
    logoUrl: String(payload?.logoUrl || ''),
    bannerUrl: String(payload?.bannerUrl || ''),
    storeNameDisplay: String(payload?.storeNameDisplay || payload?.storeName || 'TOPLEAD'),
    storeName: String(payload?.storeName || payload?.storeNameDisplay || 'TOPLEAD'),
    coachLabel: String(payload?.coachLabel || '教练'),
    backgroundColor: String(payload?.backgroundColor || ''),
    listImage: String(payload?.listImage || ''),
    isDark: payload?.isDark !== false,
    auditStatus: payload?.auditStatus === 'REJECTED' ? 'REJECTED' : payload?.auditStatus === 'PENDING' ? 'PENDING' : 'APPROVED',
  }
}

export async function getTheme(forceRefresh = false): Promise<Theme> {
  const themeStore = useThemeStore()

  if (!forceRefresh) {
    const cachedTheme = await themeStore.getTheme()
    if (cachedTheme?.tenantId) {
      return cachedTheme
    }
  }

  try {
    const theme = normalizeTheme(await get<Theme>(API.THEME.CURRENT, undefined, {
      showLoading: false,
      showError: false,
    }))

    themeStore.setTheme(theme)
    return theme
  } catch (error) {
    console.error('getTheme failed', error)
    return themeStore.themeConfig
  }
}

export async function getPublicTheme(tenantId: number): Promise<Theme | null> {
  try {
    const theme = normalizeTheme(
      await get<any>(API.THEME.PUBLIC, { tenantId, _t: Date.now() }, {
        showLoading: false,
        showError: false,
        header: {
          Authorization: '',
          'X-Tenant-Id': String(tenantId || ''),
        },
      }),
      tenantId,
    )

    const themeStore = useThemeStore()
    themeStore.setTheme(theme)
    return theme
  } catch (error) {
    console.error('getPublicTheme failed', error)
    return null
  }
}

export async function applyTheme(forceRefresh = false): Promise<void> {
  const themeStore = useThemeStore()
  const theme = await getTheme(forceRefresh)
  themeStore.applyTheme(theme)
}

export default {
  getTheme,
  getPublicTheme,
  applyTheme,
}

