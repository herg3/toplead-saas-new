import { get, post } from '../utils/request'
import { API, getApiOrigin } from './api'
import { resolveImageUrl } from '@/utils/image'

export interface ActivityItem {
  id: number
  title: string
  coverImage: string
  description: string
  startTime: string
  endTime: string
  registrationStartTime: string
  registrationEndTime: string
  thresholdType: string
  thresholdConfig: Record<string, any>
  maxParticipants: number
  approvalMode: string
  paymentRequired: boolean
  priceCents: number
  paymentStatus: string
  paymentAmountCents: number
  registered: boolean
  registrationStatus: string
}

function normalizeActivity(item: any): ActivityItem {
  const apiOrigin = getApiOrigin()
  return {
    id: Number(item?.id || 0),
    title: String(item?.title || '未命名活动'),
    coverImage: resolveImageUrl(item?.coverImage || '', apiOrigin, ''),
    description: String(item?.description || ''),
    startTime: String(item?.startTime || ''),
    endTime: String(item?.endTime || ''),
    registrationStartTime: String(item?.registrationStartTime || ''),
    registrationEndTime: String(item?.registrationEndTime || ''),
    thresholdType: String(item?.thresholdType || 'NONE'),
    thresholdConfig: item?.thresholdConfig && typeof item.thresholdConfig === 'object' ? item.thresholdConfig : {},
    maxParticipants: Number(item?.maxParticipants || 0),
    approvalMode: String(item?.approvalMode || 'AUTO'),
    paymentRequired: Boolean(item?.paymentRequired),
    priceCents: Number(item?.priceCents || 0),
    paymentStatus: String(item?.paymentStatus || ''),
    paymentAmountCents: Number(item?.paymentAmountCents || 0),
    registered: Boolean(
      item?.registered || ['PENDING_REVIEW', 'APPROVED', 'REGISTERED'].includes(String(item?.registrationStatus || '')),
    ),
    registrationStatus: String(item?.registrationStatus || ''),
  }
}

export async function getActivityList(): Promise<ActivityItem[]> {
  const payload = await get<any>(API.ACTIVITY.PUBLIC_LIST, undefined, { showLoading: false })
  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload)
        ? payload
        : []
  return rawItems.map(normalizeActivity)
}

export async function getActivityDetail(id: number): Promise<ActivityItem> {
  const payload = await get<any>(API.ACTIVITY.PUBLIC_DETAIL(id), undefined, { showLoading: false })
  return normalizeActivity(payload || {})
}

export async function registerActivity(id: number): Promise<void> {
  await post(API.ACTIVITY.REGISTER(id), undefined)
}

export async function cancelActivity(id: number): Promise<void> {
  await post(API.ACTIVITY.CANCEL(id), undefined)
}

export async function payActivity(id: number): Promise<void> {
  await post(API.ACTIVITY.PAY(id), undefined)
}

export default {
  getActivityList,
  getActivityDetail,
  registerActivity,
  cancelActivity,
  payActivity,
}
