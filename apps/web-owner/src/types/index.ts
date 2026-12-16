// 用户相关
export interface User {
  id: number
  phone: string
  nickname: string
  avatar: string
  role: 'OWNER' | 'STAFF'
  tenantId: number
  createdAt: string
}

export interface LoginForm {
  phone: string
  code?: string
  password?: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: User
}

// 会员相关
export interface Member {
  id: number
  phone: string
  nickname: string
  avatar: string
  gender: number
  birthday: string | null
  memberCards: MemberCard[]
  tags: string[]
  coachId: number | null
  coachName: string | null
  totalBookings: number
  totalConsumption: number
  lastVisitAt: string | null
  createdAt: string
  status: 'ACTIVE' | 'INACTIVE'
}

export interface MemberCard {
  id: number
  name: string
  type: 'TIMES' | 'DURATION' | 'UNLIMITED'
  totalTimes: number | null
  remainingTimes: number | null
  startDate: string
  endDate: string
  status: 'ACTIVE' | 'EXPIRED' | 'FROZEN'
}

// 课程相关
export interface Course {
  id: number
  name: string
  type: 'GROUP' | 'PRIVATE'
  description: string
  duration: number
  capacity: number
  maxStudents?: number
  price: number
  coachId: number | null
  coachName: string | null
  coach?: { id?: number; name?: string | null } | null
  allowedCoachIds?: number[]
  location: string
  coverImage: string
  difficulty?: number
  status: 'ACTIVE' | 'INACTIVE' | 0 | 1
  createdAt: string
}

export interface Schedule {
  id: number
  courseId: number
  seriesId?: number | null
  courseName: string
  coachId: number
  resourceId?: number | null
  resourceName?: string
  coachName: string
  startTime: string
  endTime: string
  capacity: number
  maxStudents?: number
  location?: string
  bookedCount: number
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'UPCOMING' | 'ONGOING'
  course?: {
    id?: number
    name?: string
    duration?: number
    type?: string
  } | null
  coach?: {
    id?: number
    name?: string
    avatar?: string | null
  } | null
  resource?: {
    id?: number
    name?: string
    type?: string
    capacity?: number | null
  } | null
}

export interface ScheduleResource {
  id: number
  name: string
  code?: string | null
  type: string
  capacity?: number | null
  status: number
  remark?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface ScheduleNotificationTask {
  id: number
  userId: number
  scheduleId: number
  bookingId?: number | null
  changeLogId?: number | null
  notificationType: string
  channel: string
  status: string
  payloadJson?: string | null
  readAt?: string | null
  sentAt?: string | null
  errorMessage?: string | null
  createdAt: string
  updatedAt?: string
  user?: {
    id: number
    nickname?: string | null
    phone?: string | null
    avatar?: string | null
  } | null
  booking?: {
    id: number
    bookingNo?: string
    status?: string
    waitlistOrder?: number | null
  } | null
  changeLog?: {
    id: number
    actionType: string
    scope: string
    reason?: string | null
    beforeStartTime?: string | null
    afterStartTime?: string | null
    beforeEndTime?: string | null
    afterEndTime?: string | null
  } | null
  schedule?: {
    id: number
    startTime: string
    endTime: string
    location?: string | null
    course?: {
      id?: number
      name?: string
      coverImage?: string | null
    } | null
    coach?: {
      id?: number
      name?: string | null
      avatar?: string | null
    } | null
  } | null
}

export interface ScheduleSeriesRule {
  id: number
  tenantId: number
  courseId: number
  coachId: number
  resourceId?: number | null
  name?: string | null
  startDate: string
  endDate: string
  weekdays: string
  startTime: string
  endTime: string
  location?: string | null
  maxStudents: number
  status: 'ACTIVE' | 'PAUSED' | 'ENDED' | string
  createdBy?: number | null
  createdRole?: string | null
  createdAt: string
  updatedAt: string
  course?: {
    id?: number
    name?: string
    type?: string
    coverImage?: string | null
  } | null
  coach?: {
    id?: number
    name?: string | null
    avatar?: string | null
  } | null
  resource?: {
    id?: number
    name?: string
    type?: string
    capacity?: number | null
  } | null
  creator?: {
    id?: number
    nickname?: string | null
    phone?: string | null
  } | null
  _count?: {
    legacySeries?: number
    exceptionRules?: number
  }
}

export interface ScheduleExceptionRule {
  id: number
  tenantId: number
  seriesRuleId: number
  scheduleId?: number | null
  targetDate: string
  actionType: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE' | string
  newCoachId?: number | null
  newResourceId?: number | null
  newStartTime?: string | null
  newEndTime?: string | null
  reason?: string | null
  status: 'ACTIVE' | 'APPLIED' | 'REVOKED' | string
  createdBy?: number | null
  createdRole?: string | null
  createdAt: string
  updatedAt: string
  schedule?: {
    id?: number
    startTime?: string
    endTime?: string
    status?: string
  } | null
  newCoach?: {
    id?: number
    name?: string | null
    avatar?: string | null
  } | null
  newResource?: {
    id?: number
    name?: string
    type?: string
    capacity?: number | null
  } | null
  creator?: {
    id?: number
    nickname?: string | null
    phone?: string | null
  } | null
}

// 教练相关
export interface Coach {
  id: number
  userId: number
  name: string
  avatar: string
  phone: string
  gender: number
  specialty: string[]
  introduction: string
  hourlyRate: number
  status: 'ACTIVE' | 'INACTIVE' | 'RESIGNED'
  totalCourses: number
  totalStudents: number
  rating: number
  joinDate: string
  createdAt: string
}

export interface CoachScheduleChangeRequest {
  id: number
  tenantId: number
  coachId: number
  scheduleId: number
  actionType: 'RESCHEDULE' | 'SUBSTITUTE' | string
  applyScope: 'single' | 'future' | 'series' | string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string
  payloadJson?: string | null
  payload?: {
    startTime?: string
    endTime?: string
    location?: string
    resourceId?: number | null
    maxStudents?: number | null
    coachId?: number | null
  } | null
  reason?: string | null
  auditRemark?: string | null
  auditedAt?: string | null
  createdAt: string
  updatedAt: string
  coach?: {
    id?: number
    name?: string | null
    avatar?: string | null
  } | null
  schedule?: {
    id?: number
    startTime?: string
    endTime?: string
    location?: string | null
    course?: {
      id?: number
      name?: string
    } | null
  } | null
}

// 订单相关
export interface Order {
  id: number
  orderNo: string
  memberId: number
  memberName: string
  memberPhone: string
  type: 'CARD' | 'COURSE' | 'PRODUCT'
  productName: string
  amount: number
  paymentMethod: 'WECHAT' | 'ALIPAY' | 'CASH' | 'TRANSFER'
  status: 'PENDING' | 'PAID' | 'REFUNDED' | 'CANCELLED'
  paidAt: string | null
  refundedAt: string | null
  createdAt: string
}

// 财务相关
export interface FinanceStats {
  totalRevenue: number
  totalExpense: number
  profit: number
  revenueByType: { type: string; amount: number }[]
  trendData: { date: string; revenue: number; expense: number }[]
}

// 店铺装修相关
export interface ThemeConfig {
  id?: number
  primaryColor: string
  secondaryColor: string
  backgroundColor?: string
  isDark?: boolean
  coachLabel?: string
  logo?: string
  logoUrl?: string
  banners?: string[]
  bannerUrl?: string
  listImage?: string
  storeName: string
  template?: string
  status?: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'
  rejectReason?: string | null
  updatedAt?: string
}

// 店铺设置相关
export interface StoreSettings {
  id: number
  name: string
  logo: string
  phone: string
  address: string
  businessHours: { day: number; start: string; end: string; closed: boolean }[]
  bookingRules: {
    advanceBookingDays: number
    cancelBeforeHours: number
    maxBookingsPerDay: number
  }
  notifications: {
    smsEnabled: boolean
    wechatEnabled: boolean
    bookingReminder: boolean
    expirationReminder: boolean
  }
}

// 仪表盘相关
export interface DashboardStats {
  todayRevenue: number
  todayRevenueChange: number
  newMembers: number
  newMembersChange: number
  todayBookings: number
  todayBookingsChange: number
  pendingTasks: number
}

// 分页相关
export interface PageParams {
  page: number
  pageSize: number
}

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

// API 响应
export interface ApiResponse<T = any> {
  code: number
  message: string
  data: T
}

export interface ScheduleOperationalItem extends Schedule {
  waitlistCount: number
  bookedRate: number
  isFull: boolean
  hasWaitlist: boolean
  hasConflict: boolean
}

export interface ScheduleConflictItem {
  type: 'COACH' | 'RESOURCE' | string
  date: string
  overlapStart: string
  overlapEnd: string
  coachId?: number
  coachName?: string
  resourceId?: number | null
  resourceName?: string | null
  schedules: Schedule[]
}

export interface ScheduleDashboardData {
  startDate: string
  endDate: string
  summary: {
    totalSchedules: number
    todaySchedules: number
    fullSchedules: number
    waitlistSchedules: number
    conflictSchedules: number
    conflictCount: number
    pendingNotifications: number
    activeRules: number
    pausedRules: number
    exceptionCount: number
  }
  hotspots: ScheduleOperationalItem[]
  coachLoad: Array<{
    coachId: number
    coachName: string
    avatar?: string | null
    scheduleCount: number
    bookedCount: number
    fullCount: number
  }>
  resourceLoad: Array<{
    resourceId: number
    resourceName: string
    type?: string | null
    scheduleCount: number
    bookedCount: number
    capacity: number
    utilizationRate: number
  }>
  conflicts: ScheduleConflictItem[]
}

export interface ScheduleTimelineData {
  view: 'day' | 'week' | string
  startDate: string
  endDate: string
  summary: {
    totalSchedules: number
    fullSchedules: number
    waitlistSchedules: number
    conflictSchedules: number
  }
  groups: Array<{
    date: string
    schedules: ScheduleOperationalItem[]
  }>
}

export interface ScheduleConflictPageData {
  startDate: string
  endDate: string
  total: number
  page: number
  pageSize: number
  totalPages: number
  summary: {
    coachConflicts: number
    resourceConflicts: number
    affectedSchedules: number
  }
  list: ScheduleConflictItem[]
}
