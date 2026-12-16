export type ShareQuery = Record<string, string | number | boolean | undefined | null>

const TENANT_KEYS = ['tenantId', 'tenant_id']

export function getCurrentTenantId(): number {
  return Number(uni.getStorageSync('tenantId') || 0)
}

export function enableShareMenu() {
  try {
    uni.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline'],
    } as any)
  } catch (error) {
    console.error('showShareMenu failed', error)
  }
}

export function buildSharePath(path: string, query: ShareQuery = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return params ? `${normalizedPath}?${params}` : normalizedPath
}

export function buildTenantShareQuery(query: ShareQuery = {}) {
  const tenantId = getCurrentTenantId()
  return {
    ...query,
    ...(tenantId ? { tenantId } : {}),
  }
}

export function buildTimelineQuery(query: ShareQuery = {}) {
  return Object.entries(buildTenantShareQuery(query))
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
}

export function getShareImage(...candidates: Array<string | undefined | null>) {
  return candidates.find((item) => typeof item === 'string' && item.trim()) || ''
}

export function applySharedTenant(options?: Record<string, any>) {
  const tenantId = resolveTenantId(options)
  if (tenantId) {
    uni.setStorageSync('tenantId', String(tenantId))
  }
  return tenantId
}

function resolveTenantId(options?: Record<string, any>) {
  if (!options) return 0

  for (const key of TENANT_KEYS) {
    const direct = Number(options[key] || 0)
    if (direct > 0) return direct
  }

  const scene = String(options.scene || '').trim()
  if (!scene) return 0

  try {
    const decoded = decodeURIComponent(scene)
    const search = parseQuery(decoded.includes('=') ? decoded : `tenantId=${decoded}`)
    for (const key of TENANT_KEYS) {
      const value = Number(search[key] || 0)
      if (value > 0) return value
    }
  } catch (error) {
    console.error('resolve shared tenant failed', error)
  }

  return 0
}

function parseQuery(value: string) {
  return value
    .replace(/^\?/, '')
    .split('&')
    .filter(Boolean)
    .reduce<Record<string, string>>((acc, pair) => {
      const [rawKey, rawValue = ''] = pair.split('=')
      if (!rawKey) return acc
      acc[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue)
      return acc
    }, {})
}
