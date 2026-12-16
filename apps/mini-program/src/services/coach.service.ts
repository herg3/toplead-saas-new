import { get, post } from '../utils/request'
import { API } from './api'
import type {
  CoachProfile,
  CoachSettings,
  CoachStats,
  Earnings,
  EarningsQueryParams,
  EarningsSummary,
  FollowUp,
  Schedule,
  ScheduleQueryParams,
  ScheduleSlot,
  Student,
  StudentDetail,
  StudentSearchParams,
  VerifyResult,
  WithdrawInfo,
  WithdrawRecord,
} from '../types/coach'
import type { PaginatedResponse } from '../types'

const COACH_SETTINGS_STORAGE_KEY = 'coach_settings_local'
const COACH_SCHEDULE_SETTINGS_STORAGE_KEY = 'coach_schedule_settings_local'

function normalizeCoachStats(payload: any): CoachStats {
  return {
    todayCourses: Number(payload?.todayCourses ?? payload?.todayCourseCount ?? 0),
    todayStudents: Number(payload?.todayStudents ?? payload?.todayStudentCount ?? 0),
    todayIncome: Number(payload?.todayIncome ?? 0),
    weekCourses: Number(payload?.weekCourses ?? payload?.weekCourseCount ?? 0),
    monthIncome: Number(payload?.monthIncome ?? 0),
    totalCourses: Number(payload?.totalCourses ?? payload?.weekCourses ?? 0),
    totalStudents: Number(payload?.totalStudents ?? payload?.todayStudents ?? 0),
    totalEarnings: Number(payload?.totalEarnings ?? payload?.monthIncome ?? 0),
    monthCourses: Number(payload?.monthCourses ?? payload?.weekCourses ?? 0),
  }
}

function normalizeSchedule(item: any): Schedule {
  return {
    id: Number(item?.id || 0),
    courseId: Number(item?.courseId || item?.course?.id || 0),
    courseName: String(item?.courseName || item?.course?.name || item?.name || '未命名课程'),
    startTime: String(item?.startTime || ''),
    endTime: String(item?.endTime || ''),
    status: (item?.status || 'SCHEDULED') as Schedule['status'],
    studentCount: Number(item?.studentCount ?? item?.bookedCount ?? item?.bookingCount ?? 0),
    location: String(item?.location || item?.venueName || '待定'),
    maxStudents: item?.maxStudents ?? item?.capacity,
    description: item?.description,
  }
}

function normalizeCoachProfile(payload: any): CoachProfile {
  const specialties = Array.isArray(payload?.specialties)
    ? payload.specialties
    : String(payload?.specialty || '')
        .split(/[,\u3001\uff0c/]/)
        .map((item) => item.trim())
        .filter(Boolean)

  return {
    id: payload?.id || 0,
    name: String(payload?.name || ''),
    avatar: String(payload?.avatar || ''),
    phone: String(payload?.phone || ''),
    specialty: String(payload?.specialty || specialties.join(' / ')),
    specialties,
    introduction: String(payload?.introduction || ''),
    availableTimeSlots: Array.isArray(payload?.availableTimeSlots) ? payload.availableTimeSlots : [],
    certifications: Array.isArray(payload?.certifications) ? payload.certifications : [],
    yearsOfExperience: payload?.yearsOfExperience,
  }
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

export async function getSchedule(
  date: string,
  type: 'day' | 'week' | 'month' = 'day',
): Promise<Schedule[]> {
  const params: ScheduleQueryParams = { date, type }
  const payload = await get<any>(API.COACH.SCHEDULE, params, { showLoading: false, showError: false })
  const list = Array.isArray(payload) ? payload : Array.isArray(payload?.list) ? payload.list : []
  return list.map((item: any) => normalizeSchedule(item))
}

export async function getStudents(params?: StudentSearchParams): Promise<PaginatedResponse<Student>> {
  return get<PaginatedResponse<Student>>(API.COACH.STUDENTS, params, { showLoading: false, showError: false })
}

export async function getStudentDetail(studentId: number): Promise<StudentDetail> {
  return get<StudentDetail>(API.COACH.STUDENT_DETAIL(studentId), undefined, { showLoading: false, showError: false })
}

export async function verifyCode(code: string): Promise<VerifyResult> {
  return post<VerifyResult>(API.COACH.VERIFY_CODE, { code }, { showLoading: false, showError: false })
}

export async function addFollowUp(studentId: number, content: string): Promise<FollowUp> {
  return post<FollowUp>(API.COACH.ADD_FOLLOW_UP, { studentId, content }, { showLoading: false, showError: false })
}

export async function getEarnings(params: EarningsQueryParams): Promise<{ list: Earnings[]; summary: EarningsSummary }> {
  const payload = await get<any>(API.COACH.EARNINGS, params, { showLoading: false, showError: false })
  if (payload?.list && payload?.summary) {
    return payload
  }
  return {
    list: [],
    summary: {
      totalAmount: Number(payload?.totalEarnings ?? payload?.monthIncome ?? 0),
      pendingAmount: 0,
      paidAmount: Number(payload?.todayIncome ?? 0),
      withdrawnAmount: 0,
      availableAmount: Number(payload?.monthIncome ?? 0),
    },
  }
}

export async function getWithdrawInfo(): Promise<WithdrawInfo> {
  const payload = await get<any>(API.COACH.WITHDRAW_INFO, undefined, { showLoading: false, showError: false })
  const records = Array.isArray(payload?.records) ? payload.records : []
  const balance = Number(payload?.balance ?? 0)
  return {
    availableAmount: balance,
    minAmount: 100,
    maxAmount: 20000,
    dailyLimit: 3,
    todayCount: 0,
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
  return Array.isArray(payload?.records) ? payload.records : []
}

export async function submitWithdrawRequest(data: {
  amount: number
  accountType: string
  accountName?: string
  accountNo?: string
}): Promise<{ success: boolean; withdrawId?: number }> {
  return post(API.COACH.REQUEST_WITHDRAW, {
    amount: data.amount,
    accountType: data.accountType,
    accountName: data.accountName || '微信零钱',
    accountNo: data.accountNo,
  }, { showLoading: false, showError: false })
}

export async function requestWithdraw(amount: number): Promise<{ success: boolean; withdrawId: number }> {
  return submitWithdrawRequest({ amount, accountType: 'wechat', accountName: '微信零钱' }) as Promise<{ success: boolean; withdrawId: number }>
}

export async function updateCoachProfile(profile: Partial<CoachProfile>): Promise<{ success: boolean }> {
  return post<{ success: boolean }>(API.COACH.UPDATE_PROFILE, profile, { showLoading: false, showError: false })
}

export async function getCoachProfile(): Promise<CoachProfile> {
  const payload = await get<any>(API.COACH.PROFILE, undefined, { showLoading: false, showError: false })
  return normalizeCoachProfile(payload)
}

export async function getCourseDetail(courseId: number): Promise<Schedule> {
  const courses = await get<any[]>(API.COACH.MY_COURSES, undefined, { showLoading: false, showError: false })
  const found = Array.isArray(courses)
    ? courses.find((item: any) => Number(item?.id || item?.courseId || 0) === courseId)
    : null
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
  getSchedule,
  getStudents,
  getStudentDetail,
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
}

