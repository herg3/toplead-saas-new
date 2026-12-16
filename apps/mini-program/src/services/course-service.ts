import { get, post } from '../utils/request'
import { API, getApiOrigin } from './api'
import type {
  Course,
  CourseEntitlement,
  CourseGroupRule,
  CourseGroupSession,
  CourseListParams,
  PaginatedResponse,
} from '../types'
import { resolveImageUrl } from '@/utils/image'

function mapScheduleToCourse(item: any): Course {
  const course = item?.course || {}
  const coach = item?.coach || {}
  const apiOrigin = getApiOrigin()

  return {
    id: Number(item?.id || course?.id || 0),
    courseId: Number(course?.id || item?.courseId || item?.id || 0),
    tenantId: Number(item?.tenantId || course?.tenantId || 0),
    name: String(course?.name || item?.name || '未命名课程'),
    type: String(course?.type || item?.type || 'GROUP') as Course['type'],
    coachId: Number(item?.coachId || coach?.id || course?.coachId || 0),
    coachName: String(coach?.name || item?.coachName || ''),
    coachAvatar: resolveImageUrl(coach?.avatar || item?.coachAvatar || item?.coach?.avatar || '', apiOrigin, ''),
    startTime: String(item?.startTime || ''),
    endTime: String(item?.endTime || ''),
    capacity: Number(item?.maxStudents || item?.capacity || course?.maxStudents || 0),
    bookedCount: Number(item?.bookedCount || 0),
    status: String(item?.status || 'SCHEDULED') as Course['status'],
    duration: Number(course?.duration || item?.duration || 0) || undefined,
    difficulty: Number(course?.difficulty || item?.difficulty || 0) || undefined,
    description: String(course?.description || item?.description || ''),
    coverImage: resolveImageUrl(
      course?.coverImage ||
        item?.coverImage ||
        course?.imageUrl ||
        item?.imageUrl ||
        course?.image ||
        item?.image ||
        course?.cover ||
        item?.cover ||
        '',
      apiOrigin,
      '',
    ),
    price: Number(course?.price || item?.price || 0) || undefined,
    location: String(item?.location || course?.location || ''),
    waitlistCount: Number(item?.waitlistCount || 0) || undefined,
    coachIntroduction: String(coach?.introduction || item?.coachIntroduction || ''),
    coachSpecialty: coach?.specialty || item?.coachSpecialty || '',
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

function getCurrentTenantId() {
  return Number(uni.getStorageSync('tenantId') || 0)
}

export async function getCourseList(params: CourseListParams): Promise<PaginatedResponse<Course>> {
  const requestParams = {
    ...params,
    forExport: params.forExport ? '1' : undefined,
    tenantId: getCurrentTenantId(),
  }
  const payload = await get<any>(API.COURSE.LIST, requestParams)
  return normalizeCourseListResponse(payload, requestParams)
}

export async function getCourseDetail(id: number): Promise<Course> {
  const payload = await get<any>(API.COURSE.DETAIL(id), { tenantId: getCurrentTenantId() })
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

export async function getCourseGroupRule(courseId: number): Promise<CourseGroupRule | null> {
  const payload = await get<any>(
    API.COURSE_GROUP.PUBLIC_RULE(courseId),
    { tenantId: getCurrentTenantId() },
    { showLoading: false, showError: false },
  )
  return payload || null
}

export async function createCourseGroupSession(courseId: number): Promise<CourseGroupSession> {
  return post<CourseGroupSession>(API.COURSE_GROUP.CREATE_SESSION(courseId), {})
}

export async function getCourseGroupSession(id: number, courseId?: number): Promise<CourseGroupSession> {
  return get<CourseGroupSession>(
    API.COURSE_GROUP.SESSION_DETAIL(id),
    { courseId },
    { showLoading: false },
  )
}

export async function joinCourseGroupSession(id: number): Promise<CourseGroupSession> {
  return post<CourseGroupSession>(API.COURSE_GROUP.JOIN_SESSION(id), {})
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
  getCourseGroupRule,
  createCourseGroupSession,
  getCourseGroupSession,
  joinCourseGroupSession,
  getMyCourseEntitlements,
}
