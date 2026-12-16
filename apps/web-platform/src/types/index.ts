// P�����Ͷ���

export type UserRole = 'PLATFORM' | 'OWNER' | 'COACH' | 'USER'

export interface PageParams {
  page?: number
  pageSize?: number
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface PlatformUser {
  id: number
  username?: string
  nickname?: string
  phone?: string
  email?: string
  role: UserRole
  status: number
  tenantId?: number
  tenant?: { id?: number; name: string } | null
  tenants?: { tenant: { id: number; name: string }; role: string }[]
  createdAt: string
  updatedAt?: string
}

export interface Tenant {
  id: number
  name: string
  contactName: string
  contactPhone: string
  email?: string
  address?: string
  logo?: string
  status: number
  mallEnabled?: boolean
  planId?: number
  planExpireAt?: string
  createdAt: string
  updatedAt: string
  plan?: SubscriptionPlan
  _count?: {
    users: number
    courses: number
    coaches: number
  }
}

export interface TenantApplication {
  id: number
  name: string
  contactName: string
  contactPhone: string
  email?: string
  businessLicense?: string
  description?: string
  status: number
  rejectReason?: string
  reviewedBy?: number
  reviewedAt?: string
  tenantId?: number
  createdAt: string
}

export interface SubscriptionPlan {
  id: number
  name: string
  displayName: string
  price: number
  yearlyPrice?: number
  maxUsers: number
  maxCourses: number
  maxCoaches: number
  features?: string
  commissionRate: number
  status: number
  sortOrder: number
}

export type ThemeAuditStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface ThemeAudit {
  id: number
  tenantId: number
  submittedBy: number
  beforeData?: string
  afterData: string
  changeType: string
  status: ThemeAuditStatus
  auditedBy?: number
  auditedAt?: string
  rejectReason?: string
  createdAt: string
  tenant?: Tenant
  submitter?: { id: number; nickname: string }
  auditor?: { id: number; nickname: string }
}

export interface AuditLog {
  id: number
  tenantId?: number
  userId: number
  userRole: UserRole
  action: string
  module: string
  targetId?: number
  targetType?: string
  beforeData?: string
  afterData?: string
  ip?: string
  userAgent?: string
  createdAt: string
  tenant?: { name: string }
  user?: { nickname: string }
}

export type FinanceType = 'subscription' | 'commission' | 'withdraw' | 'refund'
export type FinanceDirection = 'in' | 'out'

export interface PlatformFinance {
  id: number
  tenantId?: number
  type: FinanceType
  amount: number
  direction: FinanceDirection
  relatedId?: number
  remark?: string
  createdAt: string
  tenant?: { name: string }
}

export interface DashboardStats {
  totalTenants: number
  activeTenants: number
  totalUsers: number
  totalRevenue: number
  monthlyRevenue: number
  pendingAudits: number
  pendingApplications: number
  recentTenants: Tenant[]
  revenueChart: { date: string; amount: number }[]
  tenantGrowth: { date: string; count: number }[]
}

export interface LoginParams {
  username: string
  password: string
}

export interface LoginResult {
  token: string
  refreshToken: string
  user: PlatformUser
}

export interface ApiResponse<T = any> {
  code: number
  message: string
  data: T
}
export interface TenantUserGroup {
  id: number
  name: string
  phone?: string
  status: number
  mallEnabled?: boolean
  scheduleExportEnabled?: boolean
  trainingPlanEnabled?: boolean
  activityEnabled?: boolean
  coachCount: number
  memberCount: number
  createdAt?: string
  owner?: {
    id?: number
    phone?: string
    nickname?: string
  } | null
}

export interface TenantCoachUser {
  id: number
  name: string
  phone?: string
  specialty?: string
  status: number
  courseCount: number
  scheduleCount: number
  trainingPlanCount: number
  lastLoginAt?: string | null
}

export interface TenantMemberUser {
  id: number
  nickname?: string
  phone?: string
  status: number
  memberCardCount: number
  bookingCount: number
  trainingRecordCount: number
  lastLoginAt?: string | null
  joinedAt?: string | null
}

export type TrainingPlanStatus = 'ACTIVE' | 'ARCHIVED'

export interface DigitalTrainingPlan {
  id: number
  tenantId: number
  tenantName: string
  coachId?: number | null
  coachName?: string
  coachPhone?: string
  courseId?: number | null
  courseName?: string
  courseType?: string
  courseStatus?: number | string
  title: string
  goal?: string
  content?: string
  contentSummary?: string
  coachNote?: string
  status: TrainingPlanStatus
  updatedBy?: number | null
  createdAt?: string
  updatedAt?: string
}

export type AgreementType = 'USER' | 'PRIVACY' | 'MERCHANT'

export interface PlatformAgreement {
  id: number | null
  type: AgreementType
  title: string
  content: string
  version: string
  status: number
  updatedBy?: number | null
  createdAt?: string | null
  updatedAt?: string | null
  isDefault?: boolean
  auditId?: number
  auditStatus?: string
  autoAuditStatus?: string
  applied?: boolean
  message?: string
}

export interface CourseGroupReportSummary {
  activeRuleCount: number
  enabledTenantCount: number
  totalSessions: number
  pendingSessions: number
  successSessions: number
  failedSessions: number
  cancelledSessions: number
  paidParticipants: number
  refundedParticipants: number
  paidAmountCents: number
  refundedAmountCents: number
  entitlementCount: number
}

export interface CourseGroupTenantReportItem {
  tenantId: number
  tenantName: string
  courseGroupEnabled: boolean
  activeRuleCount: number
  totalSessions: number
  pendingSessions: number
  successSessions: number
  failedSessions: number
  cancelledSessions: number
  paidParticipants: number
  refundedParticipants: number
  paidAmountCents: number
  refundedAmountCents: number
}

export interface CourseGroupSessionReportItem {
  id: number
  tenantId: number
  tenantName: string
  courseId: number
  courseName: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | string
  paidCount: number
  requiredParticipants: number
  groupPriceCents: number
  expiresAt?: string | null
  succeededAt?: string | null
  failedAt?: string | null
  cancelledAt?: string | null
  createdAt?: string
}

export interface CourseGroupReport {
  summary: CourseGroupReportSummary
  tenants: CourseGroupTenantReportItem[]
  recentSessions: CourseGroupSessionReportItem[]
}
