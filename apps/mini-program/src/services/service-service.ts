import { get } from '@/utils/request'
import { API, getApiOrigin } from './api'
import { resolveImageUrl } from '@/utils/image'

export interface ServiceSection {
  id: number
  name: string
  description: string
  coverImage: string
}

function normalizeServiceSection(item: any): ServiceSection {
  const apiOrigin = getApiOrigin()
  return {
    id: Number(item?.id || 0),
    name: String(item?.name || '业务板块'),
    description: String(item?.description || ''),
    coverImage: resolveImageUrl(item?.coverImage, apiOrigin, ''),
  }
}

export async function getPublicServiceList(tenantId?: number): Promise<ServiceSection[]> {
  const currentTenantId = Number(tenantId || uni.getStorageSync('tenantId') || 0)
  if (!currentTenantId) {
    return []
  }

  const payload = await get<any[]>(API.SERVICE.PUBLIC_LIST, { tenantId: currentTenantId }, {
    showLoading: false,
    showError: false,
  })

  return Array.isArray(payload) ? payload.map(normalizeServiceSection) : []
}

export default {
  getPublicServiceList,
}
