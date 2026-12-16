const tempFileCache = new Map<string, string>()
const pendingTasks = new Map<string, Promise<string>>()
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>()
const pendingSignedUrlTasks = new Map<string, Promise<string>>()

const PUBLIC_UPLOAD_PATH_PATTERN = /^\/?uploads\/(logo|banner|images)\/[^/\\]+$/i
const SIGNED_URL_REFRESH_WINDOW_SECONDS = 30

export const resolveImageUrl = (value?: string | null, apiBase: string = '', fallback: string = '') => {
  const raw = String(value || '').trim()
  if (!raw) return fallback
  if (raw.startsWith('http')) return raw
  if (!apiBase) return raw
  return raw.startsWith('/') ? `${apiBase}${raw}` : `${apiBase}/${raw}`
}

function extractPublicUploadPath(value: string, apiBase: string) {
  const raw = String(value || '').trim()
  if (!raw) return ''

  let path = raw
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw)
      const apiOrigin = apiBase ? new URL(apiBase).origin : ''
      if (apiOrigin && url.origin !== apiOrigin) return ''
      path = decodeURIComponent(url.pathname || '')
    } catch (error) {
      return ''
    }
  }

  const normalizedPath = path.replace(/^\/+/, '')
  if (!PUBLIC_UPLOAD_PATH_PATTERN.test(normalizedPath)) return ''
  return `/${normalizedPath}`
}

async function requestPublicSignedUrl(uploadPath: string, apiBase: string) {
  const endpoint = `${apiBase.replace(/\/+$/, '')}/api/upload/public-signed-url`
  const result = await new Promise<any>((resolve, reject) => {
    uni.request({
      url: endpoint,
      method: 'POST',
      data: {
        path: uploadPath,
      },
      header: {
        'Content-Type': 'application/json',
      },
      success: resolve,
      fail: reject,
    })
  })

  if (!(result.statusCode >= 200 && result.statusCode < 300)) {
    throw new Error(`public signed url failed: ${result.statusCode}`)
  }

  const body = result.data || {}
  const payload = body && typeof body === 'object' && 'data' in body ? body.data : body
  if (!payload?.url || !payload?.expiresAt) {
    throw new Error('public signed url response invalid')
  }

  const signedUrl = resolveImageUrl(payload.url, apiBase, '')
  signedUrlCache.set(uploadPath, {
    url: signedUrl,
    expiresAt: Number(payload.expiresAt),
  })

  return signedUrl
}

export const resolveSignedImageUrl = async (
  value?: string | null,
  apiBase: string = '',
  fallback: string = '',
) => {
  const raw = String(value || '').trim()
  if (!raw) return fallback
  if (!apiBase) return resolveImageUrl(raw, apiBase, fallback)

  const uploadPath = extractPublicUploadPath(raw, apiBase)
  if (!uploadPath) {
    if (/^https?:\/\//i.test(raw)) return raw
    if (/^\/?api\/upload\/private\//i.test(raw)) return resolveImageUrl(raw, apiBase, fallback)
    if (/^\/?uploads\//i.test(raw)) return resolveImageUrl(raw, apiBase, fallback)
    return raw
  }

  const now = Math.floor(Date.now() / 1000)
  const cached = signedUrlCache.get(uploadPath)
  if (cached && cached.expiresAt - SIGNED_URL_REFRESH_WINDOW_SECONDS > now) {
    return cached.url
  }

  const pending = pendingSignedUrlTasks.get(uploadPath)
  if (pending) return pending

  const task = requestPublicSignedUrl(uploadPath, apiBase).catch((error) => {
    console.warn('[image] public signed url failed:', uploadPath, error)
    return resolveImageUrl(raw, apiBase, fallback)
  })

  pendingSignedUrlTasks.set(uploadPath, task)

  try {
    return await task
  } finally {
    pendingSignedUrlTasks.delete(uploadPath)
  }
}

const persistByRequest = async (url: string) => {
  if (typeof wx === 'undefined') return ''

  try {
    const result = await new Promise<any>((resolve, reject) => {
      uni.request({
        url,
        method: 'GET',
        responseType: 'arraybuffer',
        success: resolve,
        fail: reject,
      })
    })

    if (!(result.statusCode >= 200 && result.statusCode < 300) || !result.data) {
      return ''
    }

    const extMatch = url.match(/\.(png|jpg|jpeg|webp|gif)(?:\?|$)/i)
    const ext = extMatch?.[1]?.toLowerCase() || 'png'
    const filePath = `${wx.env.USER_DATA_PATH}/img_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
    const base64 = wx.arrayBufferToBase64(result.data)

    await new Promise<void>((resolve, reject) => {
      wx.getFileSystemManager().writeFile({
        filePath,
        data: base64,
        encoding: 'base64',
        success: () => resolve(),
        fail: reject,
      })
    })

    tempFileCache.set(url, filePath)
    return filePath
  } catch (error) {
    console.warn('[image] request fallback failed:', url, error)
    return ''
  }
}

export const materializeImage = async (url: string, fallback: string = '') => {
  const raw = String(url || '').trim()
  if (!raw) return fallback
  if (!/^https?:\/\//i.test(raw)) return raw

  const cached = tempFileCache.get(raw)
  if (cached) return cached

  const pending = pendingTasks.get(raw)
  if (pending) return pending

  const task = (async () => {
    try {
      const result = await new Promise<UniApp.DownloadSuccessData>((resolve, reject) => {
        uni.downloadFile({
          url: raw,
          success: resolve,
          fail: reject,
        })
      })

      if (result.statusCode >= 200 && result.statusCode < 300 && result.tempFilePath) {
        tempFileCache.set(raw, result.tempFilePath)
        return result.tempFilePath
      }
    } catch (error) {
      console.warn('[image] download failed:', raw, error)
    }

    const localFile = await persistByRequest(raw)
    if (localFile) {
      return localFile
    }

    return fallback || raw
  })()

  pendingTasks.set(raw, task)

  try {
    return await task
  } finally {
    pendingTasks.delete(raw)
  }
}

