import { get, post } from '../utils/request'
import { API } from './api'
import type { Course, CourseEntitlement, CourseListParams, PaginatedResponse } from '../types'

function mapScheduleToCourse(item: any): Course {
  const course = item?.course || {}
  const coach = item?.coach || {}

  return {
    id: Number(item?.id || course?.id || 0),
    tenantId: Number(item?.tenantId || course?.tenantId || 0),
    name: String(course?.name || item?.name || '\u672a\u547d\u540d\u8bfe\u7a0b'),
    type: String(course?.type || item?.type || 'GROUP') as Course['type'],
    coachId: Number(item?.coachId || coach?.id || course?.coachId || 0),
    coachName: String(coach?.name || item?.coachName || ''),
    coachAvatar: String(coach?.avatar || item?.coachAvatar || ''),
    startTime: String(item?.startTime || ''),
    endTime: String(item?.endTime || ''),
    capacity: Number(item?.maxStudents || item?.capacity || course?.maxStudents || 0),
    bookedCount: Number(item?.bookedCount || 0),
    status: String(item?.status || 'SCHEDULED') as Course['status'],
    description: String(course?.description || item?.description || ''),
    coverImage: String(course?.coverImage || item?.coverImage || ''),
    price: Number(course?.price || item?.price || 0) || undefined,
    location: String(item?.location || course?.location || ''),
  }
}

function normalizeCourseListResponse(
  payload: any,
  params: CourseListParams,
): PaginatedResponse<Course> {
  if (Array.isArray(payload)) {
    const items = payload.map(mapScheduleToCourse)
    const page = Number(params?.page || 1)
    const pageSize = Number(params?.pageSize || items.length || 10)

    return {
      items,
      total: items.length,
      page,
      pageSize,
      totalPages: items.length > 0 ? Math.ceil(items.length / pageSize) : 1,
    }
  }

  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : []

  return {
    items: rawItems.map(mapScheduleToCourse),
    total: Number(payload?.total || rawItems.length || 0),
    page: Number(payload?.page || params?.page || 1),
    pageSize: Number(payload?.pageSize || params?.pageSize || rawItems.length || 10),
    totalPages: Number(payload?.totalPages || 1),
  }
}

function normalizeCourseDetailResponse(payload: any): Course {
  return mapScheduleToCourse(payload || {})
}

export async function getCourseList(params: CourseListParams): Promise<PaginatedResponse<Course>> {
  const payload = await get<any>(API.COURSE.LIST, params)
  return normalizeCourseListResponse(payload, params)
}

export async function getCourseDetail(id: number): Promise<Course> {
  const payload = await get<any>(API.COURSE.DETAIL(id))
  return normalizeCourseDetailResponse(payload)
}

export async function bookCourse(
  courseId: number,
  options?: number | { cardId?: number; courseEntitlementId?: number },
): Promise<{ bookingId: number; verifyCode: string }> {
  const bookingOptions =
    typeof options === 'number'
      ? { cardId: options }
      : options || {}
  const payload = await post<any>(API.COURSE.BOOK, {
    scheduleId: courseId,
    memberCardId: bookingOptions.cardId,
    courseEntitlementId: bookingOptions.courseEntitlementId,
  })

  return {
    bookingId: Number(payload?.id || payload?.bookingId || 0),
    verifyCode: String(payload?.verifyCode || ''),
  }
}

export async function getMyCourseEntitlements(courseId?: number): Promise<CourseEntitlement[]> {
  const payload = await get<any[]>(
    API.COURSE_GROUP.MY_ENTITLEMENTS,
    courseId ? { courseId } : undefined,
    { showLoading: false, showError: false },
  )
  return Array.isArray(payload) ? payload : []
}

export default {
  getCourseList,
  getCourseDetail,
  bookCourse,
  getMyCourseEntitlements,
}
