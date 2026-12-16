import { get } from '@/utils/request'
import { API, getApiOrigin } from './api'
import { useThemeStore } from '@/store/theme'
import type { Theme } from '@/types'
import { resolveImageUrl } from '@/utils/image'
import { normalizeCoachLabel } from '@/utils/role-label'

function normalizeTheme(payload: any, tenantId = 0): Theme {
  const apiOrigin = getApiOrigin()

  return {
    tenantId: Number(payload?.tenantId || tenantId || 0),
    primaryColor: String(payload?.primaryColor || '#d7c690'),
    secondaryColor: String(payload?.secondaryColor || '#9f905e'),
    logoUrl: resolveImageUrl(payload?.logoUrl, apiOrigin, ''),
    bannerUrl: resolveImageUrl(payload?.bannerUrl, apiOrigin, ''),
    storeNameDisplay: String(payload?.storeNameDisplay || payload?.storeName || 'TOPLEAD'),
    storeName: String(payload?.storeName || payload?.storeNameDisplay || 'TOPLEAD'),
    coachLabel: normalizeCoachLabel(payload?.coachLabel),
    backgroundColor: String(payload?.backgroundColor || ''),
    listImage: resolveImageUrl(payload?.listImage, apiOrigin, ''),
    isDark: payload?.isDark !== false,
    mallEnabled: payload?.mallEnabled === true,
    scheduleExportEnabled: payload?.scheduleExportEnabled === true,
    trainingPlanEnabled: payload?.trainingPlanEnabled === true,
    activityEnabled: payload?.activityEnabled === true,
    courseGroupEnabled: payload?.courseGroupEnabled !== false,
    auditStatus:
      payload?.auditStatus === 'REJECTED'
        ? 'REJECTED'
        : payload?.auditStatus === 'PENDING'
          ? 'PENDING'
          : 'APPROVED',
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
    const theme = normalizeTheme(
      await get<Theme>(API.THEME.CURRENT, undefined, {
        showLoading: false,
        showError: false,
      }),
    )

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
      await get<any>(
        API.THEME.PUBLIC,
        { tenantId, _t: Date.now() },
        {
          showLoading: false,
          showError: false,
          header: {
            Authorization: '',
            'X-Tenant-Id': String(tenantId || ''),
          },
        },
      ),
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
