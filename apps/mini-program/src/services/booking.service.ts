import { get, post } from '../utils/request'
import { API, getApiOrigin } from './api'
import type { Booking, BookingListParams, Course, PaginatedResponse } from '../types'
import { resolveImageUrl } from '@/utils/image'

function resolveBookingStatusText(status: string): string {
  return (
    {
      PENDING: '待确认',
      WAITLIST: '候补中',
      CONFIRMED: '预约成功',
      CHECKED_IN: '已完成',
      CANCELLED: '已取消',
      NO_SHOW: '未到店',
    }[status] || status
  )
}

function resolveCardType(template: any): 'TIMES' | 'PERIOD' | undefined {
  const type = String(template?.type || '')
  if (type === 'TIMES' || type === 'PERIOD') return type
  return undefined
}

function normalizeCourse(source: any): Course | undefined {
  if (!source) return undefined

  const course = source?.course || source
  const coach = source?.coach || {}
  const apiOrigin = getApiOrigin()

  return {
    id: Number(source?.id || course?.id || 0),
    tenantId: Number(source?.tenantId || course?.tenantId || 0),
    name: String(course?.name || source?.name || '未命名课程'),
    type: String(course?.type || source?.type || 'GROUP') as Course['type'],
    coachId: Number(source?.coachId || coach?.id || course?.coachId || 0),
    coachName: String(coach?.name || source?.coachName || ''),
    coachAvatar: resolveImageUrl(coach?.avatar || source?.coachAvatar || '', apiOrigin, ''),
    startTime: String(source?.startTime || ''),
    endTime: String(source?.endTime || ''),
    capacity: Number(source?.maxStudents || source?.capacity || course?.maxStudents || 0),
    bookedCount: Number(source?.bookedCount || 0),
    status: String(source?.status || 'SCHEDULED') as Course['status'],
    description: String(course?.description || source?.description || ''),
    coverImage: resolveImageUrl(course?.coverImage || source?.coverImage || '', apiOrigin, ''),
    price: Number(course?.price || source?.price || 0) || undefined,
    location: String(source?.location || course?.location || ''),
  }
}

function normalizeBooking(item: any): Booking {
  const schedule = item?.schedule || {}
  const memberCard = item?.memberCard || {}
  const template = memberCard?.template || {}
  const status = String(item?.status || 'PENDING') as Booking['status']

  return {
    id: Number(item?.id || 0),
    tenantId: Number(item?.tenantId || 0),
    courseId: Number(item?.courseId || schedule?.courseId || schedule?.course?.id || schedule?.id || 0),
    userId: Number(item?.userId || 0),
    scheduleId: Number(item?.scheduleId || schedule?.id || 0) || undefined,
    status,
    statusDesc: resolveBookingStatusText(status),
    verifyCode: String(item?.verifyCode || ''),
    checkedAt: item?.checkedAt ? String(item.checkedAt) : undefined,
    createdAt: String(item?.createdAt || ''),
    bookingNo: String(item?.bookingNo || ''),
    course: normalizeCourse(schedule),
    memberCard: memberCard?.id
      ? {
          id: Number(memberCard.id || 0),
          name: String(template?.name || ''),
          cardNo: String(memberCard.cardNo || ''),
          cardType: resolveCardType(template),
          remainingTimes: Number(memberCard.remainingTimes || 0) || undefined,
          expiredAt: memberCard.expiredAt ? String(memberCard.expiredAt) : undefined,
        }
      : undefined,
  }
}

function normalizeBookingList(payload: any): PaginatedResponse<Booking> {
  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload)
        ? payload
        : []

  return {
    items: rawItems.map(normalizeBooking),
    total: Number(payload?.total || rawItems.length || 0),
    page: Number(payload?.page || 1),
    pageSize: Number(payload?.pageSize || rawItems.length || 10),
    totalPages: Number(payload?.totalPages || 1),
  }
}

export async function getMyBookings(params: BookingListParams): Promise<PaginatedResponse<Booking>> {
  const payload = await get<any>(API.BOOKING.LIST, params)
  return normalizeBookingList(payload)
}

export async function getBookingDetail(id: number): Promise<Booking> {
  const payload = await get<any>(API.BOOKING.DETAIL(id))
  return normalizeBooking(payload || {})
}

export async function cancelBooking(id: number): Promise<void> {
  await post(API.BOOKING.CANCEL(id), {
    reason: '用户取消预约',
  })
}

export async function getVerifyCode(id: number): Promise<{ verifyCode: string }> {
  return get(API.BOOKING.VERIFY_CODE(id))
}

export default {
  getMyBookings,
  getBookingDetail,
  cancelBooking,
  getVerifyCode,
}
