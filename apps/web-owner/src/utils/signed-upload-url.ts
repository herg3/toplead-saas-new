import { settingsApi } from '@/api'

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>()

function isUploadPath(value: string): boolean {
  return /^\/?uploads\/(logo|banner|avatar|images)\/[^/\\]+$/i.test(value)
}

export function resolvePublicAssetUrl(value?: string | null, fallback = ''): string {
  if (!value) return fallback
  if (/^(https?:|blob:|data:)/i.test(value)) return value
  if (value.startsWith('/api/upload/private/')) return value
  if (value.startsWith('/')) return value
  return `/${value}`
}

export async function resolveSignedUploadUrl(value?: string | null, fallback = ''): Promise<string> {
  if (!value) return fallback
  if (!isUploadPath(value)) return resolvePublicAssetUrl(value, fallback)

  const cacheKey = value.replace(/^\/+/, '')
  const cached = signedUrlCache.get(cacheKey)
  const now = Math.floor(Date.now() / 1000)
  if (cached && cached.expiresAt - now > 30) {
    return cached.url
  }

  const signed = await settingsApi.createSignedUploadUrl(`/${cacheKey}`)
  signedUrlCache.set(cacheKey, signed)
  return signed.url
}

export function clearSignedUploadUrlCache(value?: string | null) {
  if (!value) {
    signedUrlCache.clear()
    return
  }

  signedUrlCache.delete(value.replace(/^\/+/, ''))
}
