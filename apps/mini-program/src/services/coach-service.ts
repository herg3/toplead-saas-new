import { get, post, put } from '../utils/request'
import { API } from './api'
import type { PaginatedResponse } from '../types'
import type {
  BatchCreateSchedulePayload,
  CoachCourse,
  CoachCardSaleLink,
  CoachCardTemplate,
  CoachProfile,
  CoachSettings,
  CoachSalesSummary,
  CoachStats,
  CustomerProfileUpdate,
  CustomerReminderItem,
  CustomerReminders,
  CreateSchedulePayload,
  Earnings,
  EarningsQueryParams,
  EarningsSummary,
  FollowUp,
  PublicCoachOption,
  ReschedulePayload,
  Schedule,
  ScheduleChangeRequestItem,
  ScheduleChangeRequestPayload,
  ScheduleSlot,
  Student,
  StudentDetail,
  StudentSearchParams,
  SubstitutePayload,
  SuspendPayload,
  VerifyResult,
  WithdrawInfo,
  WithdrawRecord,
} from '../types/coach'

const COACH_SETTINGS_STORAGE_KEY = 'coach_settings_local'
const COACH_SCHEDULE_SETTINGS_STORAGE_KEY = 'coach_schedule_settings_local'

function numberValue(value: any, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function normalizeCoachStats(payload: any): CoachStats {
  return {
    todayCourses: numberValue(payload?.todayCourses ?? payload?.todayCourseCount),
    todayStudents: numberValue(payload?.todayStudents ?? payload?.todayStudentCount),
    todayIncome: numberValue(payload?.todayIncome),
    weekCourses: numberValue(payload?.weekCourses ?? payload?.weekCourseCount),
    monthIncome: numberValue(payload?.monthIncome ?? payload?.totalEarnings),
    totalCourses: numberValue(payload?.totalCourses ?? payload?.monthCourses ?? payload?.weekCourses),
    totalStudents: numberValue(payload?.totalStudents ?? payload?.todayStudents),
    totalEarnings: numberValue(payload?.totalEarnings ?? payload?.monthIncome),
    monthCourses: numberValue(payload?.monthCourses ?? payload?.totalCourses),
  }
}

function normalizeCoachSalesSummary(payload: any): CoachSalesSummary {
  return {
    coachId: numberValue(payload?.coachId),
    coachName: String(payload?.coachName || ''),
    coachAvatar: String(payload?.coachAvatar || ''),
    saleAmount: numberValue(payload?.saleAmount),
    cardCount: numberValue(payload?.cardCount),
    customerCount: numberValue(payload?.customerCount),
    newCustomerCount: numberValue(payload?.newCustomerCount),
    renewalCount: numberValue(payload?.renewalCount),
    averageOrderAmount: numberValue(payload?.averageOrderAmount),
    refundOrVoidCount: numberValue(payload?.refundOrVoidCount),
    responsibleCustomerCount: numberValue(payload?.responsibleCustomerCount),
    churnedCustomerCount: numberValue(payload?.churnedCustomerCount),
    riskCustomerCount: numberValue(payload?.riskCustomerCount),
    churnRate: numberValue(payload?.churnRate),
  }
}

function normalizeCoachCardTemplate(item: any): CoachCardTemplate {
  return {
    id: numberValue(item?.id),
    name: String(item?.name || '会员卡'),
    type: item?.type ? String(item.type) : undefined,
    price: numberValue(item?.price),
    originalPrice: item?.originalPrice === null || item?.originalPrice === undefined ? null : numberValue(item.originalPrice),
    times: item?.times === null || item?.times === undefined ? null : numberValue(item.times),
    days: item?.days === null || item?.days === undefined ? null : numberValue(item.days),
    description: item?.description ? String(item.description) : '',
    estimatedCommission: numberValue(item?.estimatedCommission),
  }
}

function normalizeCoachCardSaleLink(item: any): CoachCardSaleLink {
  return {
    id: numberValue(item?.id),
    tenantId: numberValue(item?.tenantId),
    coachId: numberValue(item?.coachId),
    templateId: item?.templateId === null || item?.templateId === undefined ? null : numberValue(item.templateId),
    templateName: item?.templateName || null,
    templatePrice: item?.templatePrice === null || item?.templatePrice === undefined ? null : numberValue(item.templatePrice),
    saleCode: String(item?.saleCode || ''),
    status: numberValue(item?.status),
    expiresAt: item?.expiresAt || null,
    clickCount: numberValue(item?.clickCount),
    orderCount: numberValue(item?.orderCount),
    dealAmount: numberValue(item?.dealAmount),
    lastClickedAt: item?.lastClickedAt || null,
    lastSoldAt: item?.lastSoldAt || null,
    createdAt: String(item?.createdAt || ''),
    path: String(item?.path || ''),
  }
}

function normalizeSchedule(item: any): Schedule {
  const rawStatus = String(item?.status || 'SCHEDULED').toUpperCase()
  const statusMap: Record<string, Schedule['status']> = {
    UPCOMING: 'SCHEDULED',
    ONGOING: 'IN_PROGRESS',
    IN_PROGRESS: 'IN_PROGRESS',
    SCHEDULED: 'SCHEDULED',
    COMPLETED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
  }

  return {
    id: numberValue(item?.id),
    courseId: numberValue(item?.courseId || item?.course?.id),
    courseName: String(item?.courseName || item?.course?.name || item?.name || '未命名课程'),
    startTime: String(item?.startTime || item?.time || ''),
    endTime: String(item?.endTime || ''),
    status: statusMap[rawStatus] || 'SCHEDULED',
    studentCount: numberValue(item?.studentCount ?? item?.bookedCount ?? item?.bookingCount ?? item?.booked),
    location: String(item?.location || item?.venueName || item?.resourceName || '待定'),
    maxStudents: item?.maxStudents ?? item?.maxCount ?? item?.capacity,
    description: item?.description,
    resourceId: item?.resourceId ?? null,
    resourceName: item?.resourceName || item?.resource?.name,
    students: Array.isArray(item?.students)
      ? item.students.map((student: any) => ({ avatar: String(student?.avatar || '') }))
      : [],
  }
}

function normalizeCourse(item: any): CoachCourse {
  return {
    id: numberValue(item?.id),
    name: String(item?.name || '未命名课程'),
    type: item?.type,
    duration: item?.duration === undefined ? undefined : numberValue(item.duration),
    maxStudents: item?.maxStudents === undefined ? undefined : numberValue(item.maxStudents),
    price: item?.price === undefined ? undefined : numberValue(item.price),
    coverImage: item?.coverImage,
    coachId: item?.coachId,
    allowedCoachIds: Array.isArray(item?.allowedCoachIds) ? item.allowedCoachIds.map((id: any) => numberValue(id)) : [],
  }
}

function normalizeStudent(item: any): Student {
  const userId = numberValue(item?.userId || item?.id)
  const cardType = String(item?.cardType || '').toUpperCase()
  const riskFlags = Array.isArray(item?.riskFlags) ? item.riskFlags : item?.stats?.riskFlags
  const tags = Array.isArray(item?.tags)
    ? item.tags
    : [
        item?.churned ? '流失风险' : '',
        item?.birthdayInDays !== null && item?.birthdayInDays !== undefined && item.birthdayInDays <= 7 ? '生日提醒' : '',
        Array.isArray(riskFlags) && riskFlags.includes('CARD_EXPIRING') ? '即将到期' : '',
        item?.level,
        item?.cardName,
      ].filter(Boolean)

  return {
    id: userId,
    userId,
    name: String(item?.name || item?.nickname || item?.phone || '学员'),
    phone: String(item?.phone || ''),
    avatar: String(item?.avatar || ''),
    cardType: cardType === 'PERIOD' ? 'PERIOD' : 'TIMES',
    remainingTimes: numberValue(item?.remainingTimes ?? item?.remaining ?? item?.stats?.activeCardCount),
    expiryDate: String(item?.expiryDate || item?.expireDate || item?.expiredAt || item?.nextFollowDate || ''),
    tags,
    lastVisitDate: String(item?.lastVisitDate || item?.lastVisit || item?.stats?.lastClassAt || item?.lastClassAt || item?.updatedAt || ''),
    gender: item?.gender === 1 ? 'MALE' : item?.gender === 2 ? 'FEMALE' : 'UNKNOWN',
    birthday: item?.birthday,
    personality: String(item?.personality || ''),
    trainingNeeds: String(item?.trainingNeeds || ''),
    fitnessGoal: String(item?.fitnessGoal || ''),
    sportBase: String(item?.sportBase || ''),
    injuryNote: String(item?.injuryNote || ''),
    preferredClassTime: String(item?.preferredClassTime || ''),
    memberTags: String(item?.memberTags || ''),
    serviceNote: String(item?.serviceNote || ''),
    responsibleCoachName: String(item?.responsibleCoachName || ''),
    historicalAssignment: item?.historicalAssignment
      ? {
          id: numberValue(item.historicalAssignment.id),
          startedAt: String(item.historicalAssignment.startedAt || ''),
          endedAt: String(item.historicalAssignment.endedAt || ''),
          reason: String(item.historicalAssignment.reason || ''),
        }
      : undefined,
    remark: item?.remark,
  }
}

function normalizeReminderItem(item: any, type?: CustomerReminderItem['type']): CustomerReminderItem {
  const base = normalizeStudent(item)
  const riskFlags = Array.isArray(item?.riskFlags)
    ? item.riskFlags.map((flag: any) => String(flag))
    : Array.isArray(item?.stats?.riskFlags)
      ? item.stats.riskFlags.map((flag: any) => String(flag))
      : []

  return {
    ...base,
    type,
    birthdayInDays: item?.birthdayInDays ?? null,
    riskFlags,
    nextFollowDate: item?.nextFollowDate || null,
    stats: item?.stats
      ? {
          activeCardCount: numberValue(item.stats.activeCardCount),
          totalCardCount: numberValue(item.stats.totalCardCount),
          completedClassCount: numberValue(item.stats.completedClassCount),
          lastClassAt: item.stats.lastClassAt || null,
          churned: Boolean(item.stats.churned),
        }
      : undefined,
  }
}

function normalizeCustomerReminders(payload: any): CustomerReminders {
  const normalizeBucket = (key: CustomerReminderItem['type']) =>
    Array.isArray(payload?.[key]) ? payload[key].map((item: any) => normalizeReminderItem(item, key)) : []

  const birthday = normalizeBucket('birthday')
  const expiring = normalizeBucket('expiring')
  const lowTimes = normalizeBucket('lowTimes')
  const inactive = normalizeBucket('inactive')
  const followDue = normalizeBucket('followDue')

  return {
    birthday,
    expiring,
    lowTimes,
    inactive,
    followDue,
    total: numberValue(payload?.total, birthday.length + expiring.length + lowTimes.length + inactive.length + followDue.length),
  }
}

function normalizeStudentDetail(payload: any): StudentDetail {
  const base = normalizeStudent(payload)
  const sourceCards = Array.isArray(payload?.cards)
    ? payload.cards
    : Array.isArray(payload?.memberCards)
      ? payload.memberCards
      : []
  const cards = sourceCards
    .map((card: any) => ({
        id: numberValue(card?.id),
        cardType: ['PERIOD', 'DURATION', 'UNLIMITED'].includes(String(card?.cardType || card?.type || card?.template?.type || '').toUpperCase()) ? 'PERIOD' : 'TIMES',
        timesTotal: numberValue(card?.timesTotal || card?.template?.timesTotal || card?.template?.times),
        timesRemaining: numberValue(card?.timesRemaining ?? card?.remainingTimes),
        startDate: String(card?.startDate || ''),
        endDate: String(card?.endDate || card?.expiredAt || ''),
        status: numberValue(card?.status) === 1 || card?.status === 'ACTIVE' ? 'ACTIVE' : 'EXPIRED',
      }))
  const bookingHistory = Array.isArray(payload?.bookingHistory)
    ? payload.bookingHistory
    : Array.isArray(payload?.bookings)
      ? payload.bookings
      : []
  const followUps = Array.isArray(payload?.followUps) ? payload.followUps : []

  return {
    ...base,
    access: payload?.access,
    editable: payload?.editable !== false,
    cards,
    bookingHistory: bookingHistory.map((booking: any) => ({
      id: numberValue(booking?.id),
      courseName: String(booking?.courseName || booking?.schedule?.course?.name || '课程'),
      courseTime: String(booking?.courseTime || booking?.startTime || booking?.schedule?.startTime || booking?.createdAt || ''),
      status: (booking?.status || 'CONFIRMED') as StudentDetail['bookingHistory'][number]['status'],
      checkedInAt: booking?.checkedInAt || booking?.verifiedAt,
    })),
    followUps: followUps.map((item: any) => ({
      id: numberValue(item?.id),
      studentId: numberValue(item?.studentId || item?.studentUserId || base.userId),
      content: String(item?.content || ''),
      createdAt: String(item?.createdAt || ''),
      createdBy: numberValue(item?.createdBy || item?.coachId),
      createdByName: item?.createdByName || item?.coach?.name || '教练',
    })),
    totalAmount: numberValue(payload?.totalAmount),
    totalCourses: numberValue(payload?.totalCourses || payload?.completedCourses || payload?.stats?.completedClassCount),
  }
}

function normalizeCoachProfile(payload: any): CoachProfile {
  const specialties = Array.isArray(payload?.specialties)
    ? payload.specialties
    : String(payload?.specialty || '')
        .split(/[,\u3001\uff0c/]/)
        .map((item) => item.trim())
        .filter(Boolean)
  const certifications = Array.isArray(payload?.certifications)
    ? payload.certifications
    : String(payload?.certifications || '')
        .split(/[,\n\u3001\uff0c]/)
        .map((item) => item.trim())
        .filter(Boolean)

  return {
    id: payload?.id || 0,
    name: String(payload?.name || ''),
    avatar: String(payload?.avatar || ''),
    phone: String(payload?.phone || ''),
    specialty: String(payload?.specialty || specialties.join('、')),
    specialties,
    introduction: String(payload?.introduction || ''),
    availableTimeSlots: Array.isArray(payload?.availableTimeSlots) ? payload.availableTimeSlots : [],
    certifications,
    yearsOfExperience: payload?.yearsOfExperience,
    profileStatus: payload?.profileStatus,
  }
}

function normalizeWithdrawStatus(status: any): WithdrawRecord['status'] {
  if (typeof status === 'number') {
    if (status === 1) return 'PROCESSING'
    if (status === 2) return 'COMPLETED'
    if (status === 3) return 'REJECTED'
    return 'PENDING'
  }
  const normalized = String(status || 'PENDING').toUpperCase()
  if (['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED', 'FAILED', 'CANCELLED', 'PROCESSING'].includes(normalized)) {
    return normalized as WithdrawRecord['status']
  }
  return 'PENDING'
}

function normalizeScheduleDateTime(value: string, date: string) {
  const raw = String(value || '')
  if (/^\d{2}:\d{2}$/.test(raw)) return `${date}T${raw}:00`
  return raw
}

function attachScheduleDate(item: any, date: string) {
  return {
    ...item,
    startTime: normalizeScheduleDateTime(item?.startTime, item?.scheduleDate || date),
    endTime: normalizeScheduleDateTime(item?.endTime, item?.scheduleDate || date),
  }
}

function resolveScheduleDates(date: string, type: 'day' | 'week' | 'month') {
  const base = new Date(date)
  if (Number.isNaN(base.getTime()) || type === 'day') return [date]

  if (type === 'week') {
    const start = new Date(base)
    const day = start.getDay()
    start.setDate(start.getDate() - (day === 0 ? 6 : day - 1))
    return Array.from({ length: 7 }, (_, index) => {
      const item = new Date(start)
      item.setDate(start.getDate() + index)
      return item.toISOString().split('T')[0]
    })
  }

  const year = base.getFullYear()
  const month = base.getMonth()
  const days = new Date(year, month + 1, 0).getDate()
  return Array.from({ length: days }, (_, index) => new Date(year, month, index + 1).toISOString().split('T')[0])
}

function getLocalCoachSettings(): CoachSettings {
  const cached = uni.getStorageSync(COACH_SETTINGS_STORAGE_KEY)
  return {
    bookingNotification: cached?.bookingNotification ?? true,
    scheduleNotification: cached?.scheduleNotification ?? true,
    publicProfile: cached?.publicProfile ?? true,
  }
}

export async function getWorkbenchStats(date?: string): Promise<CoachStats> {
  const payload = await get<any>(API.COACH.WORKBENCH_STATS, { date }, { showLoading: false, showError: false })
  return normalizeCoachStats(payload)
}

export async function getCoachStats(date?: string): Promise<CoachStats> {
  return getWorkbenchStats(date)
}

export async function getCoachCourses(): Promise<CoachCourse[]> {
  const payload = await get<any[]>(API.COACH.MY_COURSES, undefined, { showLoading: false, showError: false })
  return Array.isArray(payload) ? payload.map(normalizeCourse) : []
}

export async function getPublicCoachOptions(): Promise<PublicCoachOption[]> {
  const tenantId = uni.getStorageSync('tenantId')
  const payload = await get<any[]>(API.COACH.PUBLIC_LIST, tenantId ? { tenantId } : undefined, {
    showLoading: false,
    showError: false,
  })
  return Array.isArray(payload)
    ? payload.map((item: any) => ({
        id: numberValue(item?.id),
        name: String(item?.name || '教练'),
        avatar: item?.avatar || '',
        specialty: item?.specialty || '',
      }))
    : []
}

export async function getSchedule(date: string, type: 'day' | 'week' | 'month' = 'day'): Promise<Schedule[]> {
  const dates = resolveScheduleDates(date, type)
  const params = dates.length === 1
    ? { date: dates[0] }
    : { startDate: dates[0], endDate: dates[dates.length - 1] }
  const payload = await get<any>(API.COACH.SCHEDULE_DETAIL_LIST, params, { showLoading: false, showError: false })
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.list) ? payload.list : []
  const list = rows.map((item: any) => attachScheduleDate(item, item?.scheduleDate || dates[0]))
  return list.map(normalizeSchedule)
}

export async function getScheduleDetail(scheduleId: number, date?: string): Promise<Schedule> {
  const targetDate = date || new Date().toISOString().split('T')[0]
  const payload = await get<any>(API.COACH.SCHEDULE_DETAIL_LIST, { date: targetDate }, { showLoading: false, showError: false })
  const list = Array.isArray(payload) ? payload : Array.isArray(payload?.list) ? payload.list : []
  const found = list.find((item: any) => numberValue(item?.id) === numberValue(scheduleId))
  return normalizeSchedule(attachScheduleDate(found || { id: scheduleId, courseId: 0, name: '排课详情', location: '待定' }, targetDate))
}

export async function createCoachSchedule(data: CreateSchedulePayload): Promise<Schedule> {
  const payload = await post<any>(API.COACH.CREATE_SCHEDULE, data, { showLoading: false, showError: false })
  return normalizeSchedule(payload)
}

export async function batchCreateCoachSchedule(data: BatchCreateSchedulePayload): Promise<{ success: number; failed: number; conflicts: string[] }> {
  return post(API.COACH.BATCH_CREATE_SCHEDULE, data, { showLoading: false, showError: false })
}

export async function startCoachSchedule(scheduleId: number) {
  return put(API.COACH.START_SCHEDULE(scheduleId), undefined, { showLoading: false, showError: false })
}

export async function endCoachSchedule(scheduleId: number) {
  return put(API.COACH.END_SCHEDULE(scheduleId), undefined, { showLoading: false, showError: false })
}

export async function rescheduleCoachSchedule(scheduleId: number, data: ReschedulePayload) {
  return put(API.COACH.RESCHEDULE_SCHEDULE(scheduleId), data, { showLoading: false, showError: false })
}

export async function suspendCoachSchedule(scheduleId: number, data: SuspendPayload) {
  return post(API.COACH.SUSPEND_SCHEDULE(scheduleId), data, { showLoading: false, showError: false })
}

export async function substituteCoachSchedule(scheduleId: number, data: SubstitutePayload) {
  return put(API.COACH.SUBSTITUTE_SCHEDULE(scheduleId), data, { showLoading: false, showError: false })
}

export async function createScheduleChangeRequest(data: ScheduleChangeRequestPayload) {
  return post(API.COACH.CREATE_CHANGE_REQUEST, data, { showLoading: false, showError: false })
}

export async function getScheduleChangeRequests(params?: {
  status?: string
  page?: number
  pageSize?: number
}): Promise<PaginatedResponse<ScheduleChangeRequestItem>> {
  const payload = await get<any>(API.COACH.CHANGE_REQUESTS, params, { showLoading: false, showError: false })
  const list = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : []

  return {
    items: list,
    total: numberValue(payload?.total || list.length),
    page: numberValue(payload?.page || params?.page, 1),
    pageSize: numberValue(payload?.pageSize || params?.pageSize || list.length, 20),
    totalPages: numberValue(payload?.totalPages, 1),
  }
}

export async function getStudents(params?: StudentSearchParams): Promise<PaginatedResponse<Student>> {
  const payload = await get<any>(API.COACH.STUDENTS, params, { showLoading: false, showError: false })
  const list = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload?.data)
        ? payload.data
        : []

  return {
    items: list.map(normalizeStudent),
    total: numberValue(payload?.total || list.length),
    page: numberValue(payload?.page || params?.page, 1),
    pageSize: numberValue(payload?.pageSize || params?.pageSize || list.length, 20),
    totalPages: numberValue(payload?.totalPages, 1),
  }
}

export async function getStudentDetail(studentId: number): Promise<StudentDetail> {
  const payload = await get<any>(API.COACH.STUDENT_DETAIL(studentId), undefined, { showLoading: false, showError: false })
  return normalizeStudentDetail(payload)
}

export async function updateStudentProfile(studentId: number, data: CustomerProfileUpdate): Promise<StudentDetail> {
  const payload = await put<any>(API.COACH.UPDATE_STUDENT_PROFILE(studentId), data, { showLoading: false, showError: false })
  return normalizeStudentDetail(payload)
}

export async function getHistoricalStudents(params?: StudentSearchParams): Promise<PaginatedResponse<Student>> {
  const payload = await get<any>(API.COACH.HISTORICAL_STUDENTS, params, { showLoading: false, showError: false })
  const list = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : []

  return {
    items: list.map(normalizeStudent),
    total: numberValue(payload?.total || list.length),
    page: numberValue(payload?.page || params?.page, 1),
    pageSize: numberValue(payload?.pageSize || params?.pageSize || list.length, 20),
    totalPages: numberValue(payload?.totalPages, 1),
  }
}

export async function getHistoricalStudentDetail(studentId: number): Promise<StudentDetail> {
  const payload = await get<any>(API.COACH.HISTORICAL_STUDENT_DETAIL(studentId), undefined, { showLoading: false, showError: false })
  return normalizeStudentDetail(payload)
}

export async function getCustomerReminders(): Promise<CustomerReminders> {
  const payload = await get<any>(API.COACH.CUSTOMER_REMINDERS, undefined, { showLoading: false, showError: false })
  return normalizeCustomerReminders(payload)
}

export async function getCoachSalesSummary(params?: {
  startDate?: string
  endDate?: string
}): Promise<CoachSalesSummary> {
  const payload = await get<any>(API.COACH.SALES_SUMMARY, params, { showLoading: false, showError: false })
  return normalizeCoachSalesSummary(payload)
}

export async function getCoachSalesGrowth(params?: { month?: string }): Promise<any> {
  return get<any>(API.COACH.SALES_GROWTH, params, { showLoading: false, showError: false })
}

export async function getCoachCardTemplates(): Promise<CoachCardTemplate[]> {
  const payload = await get<any[]>(API.COACH.CARD_TEMPLATES, undefined, { showLoading: false, showError: false })
  return Array.isArray(payload) ? payload.map(normalizeCoachCardTemplate) : []
}

export async function getCoachCardSaleLinks(): Promise<CoachCardSaleLink[]> {
  const payload = await get<any[]>(API.COACH.CARD_SALE_LINKS, undefined, { showLoading: false, showError: false })
  return Array.isArray(payload) ? payload.map(normalizeCoachCardSaleLink) : []
}

export async function createCoachCardSaleLink(templateId?: number): Promise<CoachCardSaleLink> {
  const payload = await post<any>(
    API.COACH.CARD_SALE_LINKS,
    templateId ? { templateId } : {},
    { showLoading: true, loadingText: '正在生成售卡链接...', showError: true }
  )
  return normalizeCoachCardSaleLink(payload)
}

export async function disableCoachCardSaleLink(id: number): Promise<CoachCardSaleLink> {
  const payload = await post<any>(
    API.COACH.DISABLE_CARD_SALE_LINK(id),
    {},
    { showLoading: true, loadingText: '正在停用...', showError: true }
  )
  return normalizeCoachCardSaleLink(payload)
}

export async function recordCoachCardSaleShare(id: number, channel = 'WECHAT'): Promise<CoachCardSaleLink> {
  const payload = await post<any>(
    API.COACH.CARD_SALE_LINK_SHARE(id),
    { channel },
    { showLoading: false, showError: false },
  )
  return normalizeCoachCardSaleLink(payload)
}

export async function getCoachCardSaleAssets(id: number): Promise<any> {
  return get<any>(API.COACH.CARD_SALE_LINK_ASSETS(id), undefined, { showLoading: true, loadingText: '正在读取素材...', showError: true })
}

export async function getCoachReferralRewards(params?: { page?: number; pageSize?: number }): Promise<any> {
  return get<any>(API.COACH.REFERRAL_REWARDS, params, { showLoading: false, showError: false })
}

export async function verifyCode(code: string): Promise<VerifyResult> {
  const payload = await post<any>(API.BOOKING.VERIFY, { verifyCode: code }, { showLoading: false, showError: false })
  const booking = payload?.booking || payload?.bookingInfo || {}
  return {
    success: payload?.success !== false,
    message: payload?.message || '核销成功',
    bookingInfo: {
      id: numberValue(booking?.id),
      courseName: String(booking?.courseName || booking?.schedule?.course?.name || '课程'),
      studentName: String(booking?.studentName || booking?.user?.nickname || booking?.user?.phone || '学员'),
      studentAvatar: String(booking?.studentAvatar || booking?.user?.avatar || ''),
      courseTime: String(booking?.courseTime || booking?.schedule?.startTime || ''),
      remainingTimes: booking?.remainingTimes,
    },
  }
}

export async function addFollowUp(studentId: number, content: string): Promise<FollowUp> {
  const payload = await post<any>(API.COACH.ADD_FOLLOW_UP(studentId), { studentUserId: studentId, content }, { showLoading: false, showError: false })
  return {
    id: numberValue(payload?.id),
    studentId,
    content: String(payload?.content || content),
    createdAt: String(payload?.createdAt || new Date().toISOString()),
    createdBy: numberValue(payload?.coachId),
    createdByName: payload?.createdByName || '教练',
  }
}

export async function getEarnings(params: EarningsQueryParams): Promise<{ list: Earnings[]; summary: EarningsSummary }> {
  const [statsPayload, withdrawPayload] = await Promise.all([
    get<any>(API.COACH.EARNINGS, params, { showLoading: false, showError: false }),
    get<any>(API.COACH.WITHDRAW_INFO, undefined, { showLoading: false, showError: false }).catch(() => null),
  ])
  if (statsPayload?.list && statsPayload?.summary) return statsPayload

  const balance =
    typeof withdrawPayload?.balance === 'object'
      ? numberValue(withdrawPayload.balance?.available || withdrawPayload.balance?.availableAmount)
      : numberValue(withdrawPayload?.balance)
  const total = numberValue(statsPayload?.totalEarnings ?? statsPayload?.monthIncome ?? balance)

  return {
    list: [],
    summary: {
      totalAmount: total,
      pendingAmount: 0,
      paidAmount: numberValue(statsPayload?.todayIncome ?? statsPayload?.todayEarnings),
      withdrawnAmount: 0,
      availableAmount: balance || total,
    },
  }
}

export async function getWithdrawInfo(): Promise<WithdrawInfo> {
  const payload = await get<any>(API.COACH.WITHDRAW_INFO, undefined, { showLoading: false, showError: false })
  const records = Array.isArray(payload?.records) ? payload.records : []
  const today = new Date().toISOString().split('T')[0]
  const balance =
    typeof payload?.balance === 'object'
      ? numberValue(payload.balance?.available || payload.balance?.availableAmount)
      : numberValue(payload?.balance)

  return {
    availableAmount: balance,
    minAmount: 100,
    maxAmount: 20000,
    dailyLimit: 3,
    todayCount: records.filter((item: any) => String(item?.createdAt || '').startsWith(today)).length,
    feeRate: 0,
    minFee: 0,
    accounts: [
      {
        type: 'wechat',
        name: '微信零钱',
        number: '默认到账账户',
        icon: '微',
        accountName: '微信零钱',
      },
    ],
  }
}

export async function getWithdrawRecords(): Promise<WithdrawRecord[]> {
  const payload = await get<any>(API.COACH.WITHDRAW_RECORDS, undefined, { showLoading: false, showError: false })
  const records = Array.isArray(payload?.records) ? payload.records : []
  return records.map((item: any) => ({
    id: numberValue(item?.id),
    amount: numberValue(item?.amount),
    createdAt: String(item?.createdAt || ''),
    status: normalizeWithdrawStatus(item?.status),
    reviewedAt: item?.reviewedAt || item?.processedAt,
    completedAt: normalizeWithdrawStatus(item?.status) === 'COMPLETED' ? item?.completedAt || item?.processedAt : item?.completedAt,
    rejectReason: item?.rejectReason,
    account: item?.accountNo,
    accountName: item?.accountName || item?.accountType || '微信零钱',
    remark: item?.remark,
  }))
}

export async function submitWithdrawRequest(data: {
  amount: number
  accountType: string
  accountName?: string
  accountNo?: string
}): Promise<{ success: boolean; withdrawId?: number }> {
  const payload = await post<any>(
    API.COACH.REQUEST_WITHDRAW,
    {
      amount: data.amount,
      accountType: data.accountType,
      accountName: data.accountName || '微信零钱',
      accountNo: data.accountNo,
    },
    { showLoading: false, showError: false },
  )
  return { success: true, withdrawId: payload?.id || payload?.withdrawId }
}

export async function requestWithdraw(amount: number): Promise<{ success: boolean; withdrawId: number }> {
  return submitWithdrawRequest({ amount, accountType: 'wechat', accountName: '微信零钱' }) as Promise<{
    success: boolean
    withdrawId: number
  }>
}

export async function updateCoachProfile(profile: Partial<CoachProfile>): Promise<{ success: boolean }> {
  await post(
    API.COACH.UPDATE_PROFILE,
    {
      avatar: profile.avatar,
      introduction: profile.introduction,
      specialty: profile.specialty,
      certifications: Array.isArray(profile.certifications) ? profile.certifications.join(',') : profile.certifications,
    },
    { showLoading: false, showError: false },
  )
  return { success: true }
}

export async function getCoachProfile(): Promise<CoachProfile> {
  const payload = await get<any>(API.COACH.PROFILE, undefined, { showLoading: false, showError: false })
  return normalizeCoachProfile(payload)
}

export async function getCourseDetail(courseId: number): Promise<Schedule> {
  const courses = await getCoachCourses()
  const found = courses.find((item) => item.id === courseId)
  return normalizeSchedule(found || { id: courseId, courseId, courseName: '课程详情', location: '待定' })
}

export async function getCourseStudents(_courseId: number): Promise<Student[]> {
  return []
}

export async function getSettings(): Promise<CoachSettings> {
  return getLocalCoachSettings()
}

export async function updateSettings(settings: CoachSettings): Promise<CoachSettings> {
  uni.setStorageSync(COACH_SETTINGS_STORAGE_KEY, settings)
  return settings
}

export async function getScheduleSettings(): Promise<ScheduleSlot[]> {
  const cached = uni.getStorageSync(COACH_SCHEDULE_SETTINGS_STORAGE_KEY)
  return Array.isArray(cached) ? cached : []
}

export async function updateScheduleSettings(settings: ScheduleSlot[]): Promise<{ success: boolean }> {
  uni.setStorageSync(COACH_SCHEDULE_SETTINGS_STORAGE_KEY, settings)
  return { success: true }
}

export default {
  getWorkbenchStats,
  getCoachStats,
  getCoachCourses,
  getPublicCoachOptions,
  getSchedule,
  getScheduleDetail,
  createCoachSchedule,
  batchCreateCoachSchedule,
  startCoachSchedule,
  endCoachSchedule,
  rescheduleCoachSchedule,
  suspendCoachSchedule,
  substituteCoachSchedule,
  createScheduleChangeRequest,
  getScheduleChangeRequests,
  getStudents,
  getStudentDetail,
  updateStudentProfile,
  getHistoricalStudents,
  getHistoricalStudentDetail,
  getCustomerReminders,
  getCoachSalesSummary,
  getCoachSalesGrowth,
  verifyCode,
  addFollowUp,
  getEarnings,
  getWithdrawInfo,
  getWithdrawRecords,
  submitWithdrawRequest,
  requestWithdraw,
  updateCoachProfile,
  getCoachProfile,
  getCourseDetail,
  getCourseStudents,
  getSettings,
  updateSettings,
  getScheduleSettings,
  updateScheduleSettings,
  recordCoachCardSaleShare,
  getCoachCardSaleAssets,
  getCoachReferralRewards,
}
