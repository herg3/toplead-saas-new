export interface CoachStats {
  todayCourses: number
  todayStudents: number
  todayIncome: number
  weekCourses: number
  monthIncome: number
  totalCourses?: number
  totalStudents?: number
  totalEarnings?: number
  monthCourses?: number
}

export type ScheduleStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface Schedule {
  id: number
  courseId: number
  courseName: string
  startTime: string
  endTime: string
  status: ScheduleStatus
  studentCount: number
  location: string
  maxStudents?: number
  description?: string
  resourceId?: number | null
  resourceName?: string
  students?: Array<{
    avatar: string
  }>
}

export interface CoachCourse {
  id: number
  name: string
  type?: string
  duration?: number
  maxStudents?: number
  price?: number
  coverImage?: string
  coachId?: number | null
  allowedCoachIds?: number[]
}

export interface PublicCoachOption {
  id: number
  name: string
  avatar?: string
  specialty?: string | null
}

export interface CreateSchedulePayload {
  courseId: number
  startTime: string
  endTime: string
  location?: string
  resourceId?: number
  maxStudents?: number
}

export interface BatchCreateSchedulePayload {
  courseId: number
  dates: string[]
  startTime: string
  endTime: string
  location?: string
  resourceId?: number
  maxStudents?: number
}

export interface ReschedulePayload {
  startTime: string
  endTime: string
  location?: string
  resourceId?: number
  maxStudents?: number
  applyScope?: 'single' | 'future' | 'series'
  reason?: string
}

export interface SuspendPayload {
  applyScope?: 'single' | 'future' | 'series'
  reason?: string
}

export interface SubstitutePayload {
  coachId: number
  applyScope?: 'single' | 'future' | 'series'
  reason?: string
}

export interface ScheduleChangeRequestPayload {
  actionType: 'RESCHEDULE' | 'SUBSTITUTE'
  scheduleId: number
  startTime?: string
  endTime?: string
  location?: string
  resourceId?: number
  maxStudents?: number
  coachId?: number
  applyScope?: 'single' | 'future' | 'series'
  reason?: string
}

export interface ScheduleChangeRequestItem {
  id: number
  actionType: 'RESCHEDULE' | 'SUBSTITUTE'
  scheduleId: number
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  applyScope?: 'single' | 'future' | 'series'
  reason?: string
  auditRemark?: string
  createdAt: string
  payload?: {
    startTime?: string
    endTime?: string
    location?: string
    resourceId?: number
    maxStudents?: number
    coachId?: number
  }
  schedule?: {
    id: number
    startTime?: string
    endTime?: string
    location?: string
    course?: {
      id: number
      name: string
    }
  }
}

export type StudentCardType = 'TIMES' | 'PERIOD'

export interface Student {
  id: number
  userId: number
  name: string
  phone: string
  avatar: string
  cardType: StudentCardType
  remainingTimes: number
  expiryDate: string
  tags: string[]
  lastVisitDate: string
  gender?: 'MALE' | 'FEMALE' | 'UNKNOWN'
  birthday?: string
  personality?: string
  trainingNeeds?: string
  fitnessGoal?: string
  sportBase?: string
  injuryNote?: string
  preferredClassTime?: string
  memberTags?: string
  serviceNote?: string
  responsibleCoachName?: string
  historicalAssignment?: {
    id: number
    startedAt?: string
    endedAt?: string
    reason?: string
  }
  remark?: string
}

export type CustomerReminderType = 'birthday' | 'expiring' | 'lowTimes' | 'inactive' | 'followDue'

export interface CustomerReminderItem extends Student {
  type?: CustomerReminderType
  birthdayInDays?: number | null
  riskFlags: string[]
  nextFollowDate?: string | null
  stats?: {
    activeCardCount?: number
    totalCardCount?: number
    completedClassCount?: number
    lastClassAt?: string | null
    churned?: boolean
  }
}

export interface CustomerReminders {
  birthday: CustomerReminderItem[]
  expiring: CustomerReminderItem[]
  lowTimes: CustomerReminderItem[]
  inactive: CustomerReminderItem[]
  followDue: CustomerReminderItem[]
  total: number
}

export interface CoachSalesSummary {
  coachId: number
  coachName: string
  coachAvatar?: string
  saleAmount: number
  cardCount: number
  customerCount: number
  newCustomerCount: number
  renewalCount: number
  averageOrderAmount: number
  refundOrVoidCount: number
  responsibleCustomerCount: number
  churnedCustomerCount: number
  riskCustomerCount: number
  churnRate: number
}

export interface CoachCardTemplate {
  id: number
  name: string
  type?: string
  price: number
  originalPrice?: number | null
  times?: number | null
  days?: number | null
  description?: string | null
  estimatedCommission: number
}

export interface CoachCardSaleLink {
  id: number
  tenantId: number
  coachId: number
  templateId?: number | null
  templateName?: string | null
  templatePrice?: number | null
  saleCode: string
  status: number
  expiresAt?: string | null
  clickCount: number
  orderCount: number
  dealAmount: number
  lastClickedAt?: string | null
  lastSoldAt?: string | null
  createdAt: string
  path: string
}

export interface StudentCard {
  id: number
  cardType: StudentCardType
  timesTotal?: number
  timesRemaining?: number
  startDate?: string
  endDate?: string
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'EXHAUSTED'
}

export interface StudentBooking {
  id: number
  courseName: string
  courseTime: string
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'CHECKED_IN'
  checkedInAt?: string
}

export interface FollowUp {
  id: number
  studentId: number
  content: string
  createdAt: string
  createdBy: number
  createdByName?: string
}

export interface StudentDetail extends Student {
  access?: 'CURRENT' | 'HISTORICAL'
  editable?: boolean
  cards: StudentCard[]
  bookingHistory: StudentBooking[]
  followUps: FollowUp[]
  totalAmount: number
  totalCourses: number
}

export interface CustomerProfileUpdate {
  personality?: string
  trainingNeeds?: string
  fitnessGoal?: string
  sportBase?: string
  injuryNote?: string
  preferredClassTime?: string
  memberTags?: string
  serviceNote?: string
  riskStatus?: string
  nextFollowDate?: string
}

export type EarningsStatus = 'PENDING' | 'PAID' | 'WITHDRAWN'

export interface Earnings {
  date: string
  courseName: string
  amount: number
  status: EarningsStatus
  paidAt?: string
  courseId?: number
  studentCount?: number
}

export interface EarningsSummary {
  totalAmount: number
  pendingAmount: number
  paidAmount: number
  withdrawnAmount: number
  availableAmount: number
}

export interface WithdrawAccount {
  type: string
  name: string
  number: string
  icon?: string
  accountName?: string
  accountNo?: string
}

export interface WithdrawInfo {
  availableAmount: number
  minAmount: number
  maxAmount: number
  dailyLimit: number
  todayCount: number
  feeRate: number
  minFee: number
  accounts?: WithdrawAccount[]
}

export interface WithdrawRecord {
  id: number
  amount: number
  createdAt: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'PROCESSING'
  reviewedAt?: string
  completedAt?: string
  rejectReason?: string
  account?: string
  accountName?: string
  remark?: string
}

export interface VerifyResult {
  success: boolean
  bookingInfo?: {
    id: number
    courseName: string
    studentName: string
    studentAvatar: string
    courseTime: string
    remainingTimes?: number
  }
  message?: string
}

export interface VerifyHistory {
  code: string
  verifiedAt: string
  courseName: string
  studentName: string
}

export interface TimeSlot {
  dayOfWeek: number
  startTime: string
  endTime: string
}

export interface ScheduleSlot {
  dayOfWeek: number
  timeSlot: string
}

export interface CoachSettings {
  bookingNotification: boolean
  scheduleNotification: boolean
  publicProfile: boolean
}

export interface CoachProfile {
  id: number | string
  name: string
  avatar: string
  avatarRaw?: string
  phone?: string
  specialty?: string
  specialties?: string[]
  introduction: string
  availableTimeSlots: TimeSlot[]
  certifications?: string[]
  yearsOfExperience?: number
  profileStatus?: number
}

export interface StudentSearchParams {
  keyword?: string
  tag?: string
  page?: number
  pageSize?: number
}

export interface ScheduleQueryParams {
  date: string
  type?: 'day' | 'week' | 'month'
}

export interface EarningsQueryParams {
  startDate: string
  endDate: string
  status?: EarningsStatus
}
