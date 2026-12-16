import { http } from '@/utils/request'
import type { 
  LoginForm, 
  LoginResponse, 
  User, 
  DashboardStats,
  Member,
  Coach,
  Course,
  Schedule,
  ScheduleResource,
  ScheduleNotificationTask,
  ScheduleDashboardData,
  ScheduleTimelineData,
  ScheduleConflictPageData,
  ScheduleSeriesRule,
  ScheduleExceptionRule,
  Order,
  ThemeConfig,
  StoreSettings,
  FinanceStats,
  PageParams,
  PageResult
} from '@/types'

// ============= 认证相关 =============
export const authApi = {
  // 发送验证码
  sendCode(phone: string) {
    return http.post('/auth/send-code', { phone })
  },
  
  // 登录
  login(data: LoginForm): Promise<LoginResponse> {
    return http.post('/auth/login', data)
  },
  
  // 获取当前用户信息
  getCurrentUser(): Promise<User> {
    return http.get('/auth/me')
  },
  
  // 退出登录
  logout() {
    return http.post('/auth/logout')
  },

  // 修改当前登录账号密码
  changePassword(data: { currentPassword: string; newPassword: string }): Promise<{ success: true }> {
    return http.put('/auth/password', data)
  },
}

// ============= 仪表盘 =============
export const dashboardApi = {
  // 获取统计数据
  getStats(): Promise<DashboardStats> {
    return http.get('/dashboard/today-stats')
  },
  
  // 获取趋势数据
  getTrend(days: number = 7): Promise<{ date: string; weekday?: string; revenue?: number; bookings: number; completedLessons?: number; newMembers?: number }[]> {
    return http.get('/dashboard/week-trend', { days })
  },
  
  // 获取最新订单
  getRecentOrders(limit: number = 5): Promise<Order[]> {
    return http.get('/dashboard/recent-bookings', { limit })
  },
  
  // 获取即将到期会员
  getExpiringMembers(days: number = 7): Promise<Member[]> {
    return http.get('/dashboard/expiring-cards', { days })
  },
  
  // 获取教练排行
  getCoachRanking(limit: number = 5): Promise<{ coach: Coach; hours: number }[]> {
    return http.get('/dashboard/coach-ranking', { limit })
  },
}

// ============= 会员管理 =============
export interface ImportResult {
  total: number
  success: number
  failed: number
  errors: { row: number; phone: string; reason: string }[]
}

export interface CreateMemberCardPayload {
  userId: number
  templateId: number
  salesCoachId?: number
  remark?: string
}

export const memberApi = {
  // 获取会员列表
  getList(params: PageParams & { keyword?: string; status?: string }): Promise<PageResult<Member>> {
    return http.get('/member', params)
  },
  
  // 获取会员详情
  getDetail(id: number): Promise<Member> {
    return http.get(`/member/${id}`)
  },
  
  // 更新会员信息
  update(id: number, data: Partial<Member>): Promise<void> {
    return http.put(`/member/${id}`, data)
  },
  
  // 分配教练
  assignCoach(id: number, coachId: number): Promise<void> {
    return http.post('/member/assign-coach', { memberId: id, coachId })
  },
  
  // 发送通知
  sendNotification(ids: number[], message: string): Promise<void> {
    return http.post('/member/notification', { memberIds: ids, type: 'custom', content: message })
  },
  
  // 获取预约历史
  async getBookingHistory(id: number): Promise<any[]> {
    const detail = await http.get<any>(`/member/${id}`)
    return detail?.bookings || []
  },
  
  // 获取消费记录
  async getConsumptionHistory(id: number): Promise<any[]> {
    const detail = await http.get<any>(`/member/${id}`)
    return detail?.consumption || []
  },

  // 为会员开卡
  createCard(data: CreateMemberCardPayload): Promise<any> {
    return http.post('/member/card', data)
  },
  
  // 批量导入会员
  importMembers(file: File): Promise<ImportResult> {
    const formData = new FormData()
    formData.append('file', file)
    return http.post('/member/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
  
  // 下载导入模板
  downloadTemplate() {
    return http.get('/member/import/template', {}, { responseType: 'blob' })
  },
}

// ============= 课程管理 =============
export const courseApi = {
  // 获取课程列表
  getList(params: PageParams & { type?: string; status?: number; keyword?: string }): Promise<PageResult<Course>> {
    return http.get('/course', params)
  },
  
  // 获取课程详情
  getDetail(id: number): Promise<Course> {
    return http.get(`/course/${id}`)
  },
  
  // 创建课程
  create(data: Partial<Course>): Promise<Course> {
    return http.post('/course', data)
  },
  
  // 更新课程
  update(id: number, data: Partial<Course>): Promise<Course> {
    return http.put(`/course/${id}`, data)
  },
  
  // 删除课程(下架)
  remove(id: number): Promise<void> {
    return http.delete(`/course/${id}`)
  },
  
  // 获取排课列表
  getSchedules(params: {
    courseId?: number
    coachId?: number
    resourceId?: number
    startDate?: string
    endDate?: string
    status?: string
    page?: number
    pageSize?: number
  }): Promise<{ list: Schedule[]; total: number; page: number; pageSize: number; totalPages: number }> {
    return http.get('/course/schedule/list', params)
  },
  
  // 创建排课
  getScheduleDashboard(params?: {
    startDate?: string
    endDate?: string
    coachId?: number
    courseId?: number
    resourceId?: number
  }): Promise<ScheduleDashboardData> {
    return http.get('/course/schedule/dashboard', params || {})
  },

  getScheduleTimeline(params?: {
    view?: 'day' | 'week'
    date?: string
    startDate?: string
    endDate?: string
    coachId?: number
    courseId?: number
    resourceId?: number
    status?: string
  }): Promise<ScheduleTimelineData> {
    return http.get('/course/schedule/timeline', params || {})
  },

  getScheduleConflicts(params?: {
    startDate?: string
    endDate?: string
    coachId?: number
    courseId?: number
    resourceId?: number
    type?: 'COACH' | 'RESOURCE'
    page?: number
    pageSize?: number
  }): Promise<ScheduleConflictPageData> {
    return http.get('/course/schedule/conflicts', params || {})
  },

  createSchedule(data: Partial<Schedule>): Promise<Schedule> {
    return http.post('/course/schedule', data)
  },
  
  // 取消排课
  batchCreateSchedule(data: {
    courseId: number
    coachId: number
    dates: string[]
    startTime: string
    endTime: string
    location?: string
    resourceId?: number
    maxStudents?: number
  }): Promise<{ success: number; failed: number; conflicts: string[]; seriesId?: number | null }> {
    return http.post('/course/schedule/batch', data)
  },

  updateSchedule(id: number, data: {
    coachId?: number
    startTime?: string
    endTime?: string
    location?: string
    resourceId?: number | null
    maxStudents?: number
    status?: string
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
    actionType?: 'RESCHEDULE' | 'SUBSTITUTE'
  }): Promise<{ scope: string; affected: number; seriesId?: number | null; schedule?: Schedule }> {
    return http.put(`/course/schedule/${id}`, data)
  },

  rescheduleSchedule(id: number, data: {
    startTime: string
    endTime: string
    location?: string
    resourceId?: number | null
    maxStudents?: number
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
  }): Promise<{ scope: string; affected: number; seriesId?: number | null; schedule?: Schedule }> {
    return http.post(`/course/schedule/${id}/reschedule`, data)
  },

  previewScheduleChange(id: number, data: {
    actionType: 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND'
    coachId?: number
    startTime?: string
    endTime?: string
    location?: string
    resourceId?: number | null
    maxStudents?: number
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
  }): Promise<{
    actionType: string
    scope: string
    seriesId?: number | null
    affectedSchedules: number
    affectedBookings: number
    affectedWaitlists: number
    notifyUsers: number
    requiresConfirmation: boolean
    canApply: boolean
    validationErrors: string[]
  }> {
    return http.post(`/course/schedule/${id}/change-preview`, data)
  },

  substituteSchedule(id: number, data: {
    coachId: number
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
  }): Promise<{ scope: string; affected: number; seriesId?: number | null; schedule?: Schedule }> {
    return http.post(`/course/schedule/${id}/substitute`, data)
  },

  suspendSchedule(id: number, data: {
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
  }): Promise<{ scope: string; affected: number; seriesId?: number | null }> {
    return http.post(`/course/schedule/${id}/suspend`, data)
  },

  cancelSchedule(id: number): Promise<void> {
    return http.delete(`/course/schedule/${id}`)
  },
}

export const scheduleResourceApi = {
  getList(params?: {
    keyword?: string
    type?: string
    status?: number
    page?: number
    pageSize?: number
  }): Promise<{ list: ScheduleResource[]; total: number; page: number; pageSize: number; totalPages: number }> {
    return http.get('/schedule-resource', params || {})
  },

  create(data: Partial<ScheduleResource>): Promise<ScheduleResource> {
    return http.post('/schedule-resource', data)
  },

  update(id: number, data: Partial<ScheduleResource>): Promise<ScheduleResource> {
    return http.put(`/schedule-resource/${id}`, data)
  },

  remove(id: number): Promise<void> {
    return http.delete(`/schedule-resource/${id}`)
  },
}

export const scheduleNotificationApi = {
  getList(params?: {
    status?: string
    notificationType?: string
    userId?: number
    scheduleId?: number
    courseId?: number
    unreadOnly?: boolean
    page?: number
    pageSize?: number
  }): Promise<{ list: ScheduleNotificationTask[]; total: number; page: number; pageSize: number; totalPages: number }> {
    return http.get('/schedule-notification', params || {})
  },
}

// ============= 教练管理 =============
export const scheduleSeriesRuleApi = {
  create(data: {
    name?: string
    courseId: number
    coachId: number
    resourceId?: number
    startDate: string
    endDate: string
    weekdays: string
    startTime: string
    endTime: string
    location?: string
    maxStudents: number
  }): Promise<{ rule: ScheduleSeriesRule; seriesId: number; generatedSchedules: number }> {
    return http.post('/course/schedule-series-rule', data)
  },

  getList(params?: {
    courseId?: number
    coachId?: number
    status?: string
    page?: number
    pageSize?: number
  }): Promise<{ list: ScheduleSeriesRule[]; total: number; page: number; pageSize: number; totalPages: number }> {
    return http.get('/course/schedule-series-rule', params || {})
  },

  getExceptions(id: number): Promise<ScheduleExceptionRule[]> {
    return http.get(`/course/schedule-series-rule/${id}/exceptions`)
  },

  previewChange(id: number, data: {
    actionType: 'PAUSE' | 'RESUME' | 'CREATE_EXCEPTION' | 'UPDATE_EXCEPTION' | 'REMOVE_EXCEPTION'
    exceptionId?: number
    scheduleId?: number
    targetDate?: string
    exceptionActionType?: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE'
    newCoachId?: number
    newResourceId?: number
    newStartTime?: string
    newEndTime?: string
    reason?: string
  }): Promise<{
    actionType: string
    exceptionActionType?: string
    affectedSchedules: number
    affectedBookings: number
    affectedWaitlists: number
    notifyUsers: number
    requiresConfirmation: boolean
    canApply: boolean
    validationErrors: string[]
    notes?: string[]
  }> {
    return http.post(`/course/schedule-series-rule/${id}/change-preview`, data)
  },

  update(id: number, data: {
    name?: string
    coachId?: number
    resourceId?: number
    location?: string
    maxStudents?: number
    status?: 'ACTIVE' | 'PAUSED' | 'ENDED'
  }) {
    return http.put(`/course/schedule-series-rule/${id}`, data)
  },

  pause(id: number) {
    return http.post(`/course/schedule-series-rule/${id}/pause`)
  },

  resume(id: number) {
    return http.post(`/course/schedule-series-rule/${id}/resume`)
  },

  createException(data: {
    seriesRuleId: number
    scheduleId?: number
    targetDate: string
    actionType: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE'
    newCoachId?: number
    newResourceId?: number
    newStartTime?: string
    newEndTime?: string
    reason?: string
  }) {
    return http.post('/course/schedule-exception', data)
  },

  updateException(id: number, data: {
    actionType?: 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE'
    newCoachId?: number
    newResourceId?: number
    newStartTime?: string
    newEndTime?: string
    reason?: string
  }) {
    return http.put(`/course/schedule-exception/${id}`, data)
  },

  removeException(id: number) {
    return http.delete(`/course/schedule-exception/${id}`)
  },
}

export const coachApi = {
  // 获取教练列表
  getList(params: PageParams & { status?: string }): Promise<PageResult<Coach>> {
    return http.get('/coach', params)
  },
  
  // 获取教练详情
  getDetail(id: number): Promise<Coach> {
    return http.get(`/coach/${id}`)
  },
  
  // 创建教练
  create(data: Partial<Coach>): Promise<Coach> {
    return http.post('/coach', data)
  },
  
  // 更新教练
  update(id: number, data: Partial<Coach>): Promise<void> {
    return http.put(`/coach/${id}`, data)
  },
  
  // 离职处理
  resign(id: number): Promise<void> {
    return http.delete(`/coach/${id}`)
  },
  
  // 获取教练业绩
  getPerformance(id: number, month?: string): Promise<any> {
    return http.get(`/coach/${id}/performance`, { month })
  },

  // 获取简介审核列表
  getProfileReviews(params: PageParams & { status?: number }): Promise<PageResult<any>> {
    return http.get('/coach/profile-reviews', params)
  },

  // 获取审核详情
  getProfileReviewDetail(id: number): Promise<any> {
    return http.get(`/coach/profile-reviews/${id}`)
  },

  // 审核教练简介
  auditProfile(id: number, data: { status: number; rejectReason?: string }): Promise<void> {
    return http.put(`/coach/profile-reviews/${id}/audit`, data)
  },
  
  // 批量导入教练
  getScheduleChangeRequests(params: PageParams & { status?: string }): Promise<PageResult<any>> {
    return http.get('/coach/schedule-change-requests', params)
  },

  auditScheduleChangeRequest(id: number, data: { status: 'APPROVED' | 'REJECTED'; auditRemark?: string }): Promise<void> {
    return http.put(`/coach/schedule-change-requests/${id}/audit`, data)
  },

  importCoaches(file: File): Promise<ImportResult> {
    const formData = new FormData()
    formData.append('file', file)
    return http.post('/coach/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
  
  // 下载导入模板
  downloadTemplate() {
    return http.get('/coach/import/template', {}, { responseType: 'blob' })
  },
}

// ============= 顾客档案与教练销售 =============
export interface CustomerProfileItem {
  id: number
  userId: number
  phone: string
  nickname: string
  avatar?: string
  birthday?: string | null
  responsibleCoachId?: number | null
  responsibleCoachName?: string
  firstCardOpenedAt?: string | null
  lastCardOpenedAt?: string | null
  lastClassAt?: string | null
  lastFollowUpAt?: string | null
  trainingNeeds?: string
  fitnessGoal?: string
  riskStatus?: string
  nextFollowDate?: string | null
  birthdayInDays?: number | null
  riskFlags?: string[]
  churned?: boolean
  stats?: {
    activeCardCount: number
    totalCardCount: number
    completedClassCount: number
    lastClassAt?: string | null
    riskFlags: string[]
    churned: boolean
  }
}

export interface CoachSalesStat {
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

export const customerApi = {
  getList(params: PageParams & {
    keyword?: string
    responsibleCoachId?: number
    riskStatus?: string
    birthdayDays?: number
    tagId?: number
    segment?: string
  }): Promise<PageResult<CustomerProfileItem>> {
    return http.get('/customers', params)
  },

  getDetail(userId: number): Promise<any> {
    return http.get(`/customers/${userId}`)
  },

  updateProfile(userId: number, data: Record<string, any>): Promise<any> {
    return http.put(`/customers/${userId}/profile`, data)
  },

  transferCoach(userId: number, data: { coachId: number; reason: string }): Promise<any> {
    return http.post(`/customers/${userId}/transfer-coach`, data)
  },

  getAssignments(userId: number): Promise<any[]> {
    return http.get(`/customers/${userId}/assignments`)
  },

  adjustSalesCoach(userId: number, data: { memberCardId: number; salesCoachId?: number; reason?: string }): Promise<any> {
    return http.post(`/customers/${userId}/adjust-sales-coach`, data)
  },

  assignTags(userId: number, tagIds: number[]): Promise<any> {
    return http.post(`/customers/${userId}/tags`, { tagIds })
  },

  downloadImportTemplate(): Promise<Blob> {
    return http.get('/customers/import/template', {}, { responseType: 'blob' })
  },

  exportCustomers(params?: Record<string, any>): Promise<Blob> {
    return http.get('/customers/export', params || {}, { responseType: 'blob' })
  },

  importCustomers(file: File): Promise<any> {
    const formData = new FormData()
    formData.append('file', file)
    return http.post('/customers/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

export const customerTagApi = {
  getList(): Promise<any[]> {
    return http.get('/customer-tags')
  },

  create(data: { name: string; groupName?: string; color?: string; description?: string; sortOrder?: number }): Promise<any> {
    return http.post('/customer-tags', data)
  },

  update(id: number, data: Record<string, any>): Promise<any> {
    return http.put(`/customer-tags/${id}`, data)
  },
}

export const coachSalesApi = {
  getStats(params?: { startDate?: string; endDate?: string; coachId?: number }): Promise<{
    list: CoachSalesStat[]
    unassigned: { cardCount: number; saleAmount: number }
  }> {
    return http.get('/coach-sales/stats', params || {})
  },

  getCards(params: PageParams & { startDate?: string; endDate?: string; coachId?: number }): Promise<PageResult<any>> {
    return http.get('/coach-sales/cards', params)
  },

  getUnassignedCards(params: PageParams & { startDate?: string; endDate?: string }): Promise<PageResult<any>> {
    return http.get('/coach-sales/unassigned-cards', params)
  },

  getTargets(params?: { month?: string; coachId?: number }): Promise<any> {
    return http.get('/coach-sales/targets', params || {})
  },

  upsertTarget(data: { coachId: number; month: string; targetAmount?: number; targetCardCount?: number; targetNewCustomerCount?: number }): Promise<any> {
    return http.post('/coach-sales/targets', data)
  },

  getLeaderboard(params?: { month?: string; coachId?: number }): Promise<any> {
    return http.get('/coach-sales/leaderboard', params || {})
  },

  getTrend(params?: { month?: string; coachId?: number }): Promise<any> {
    return http.get('/coach-sales/trend', params || {})
  },

  getShareStats(params?: { startDate?: string; endDate?: string; coachId?: number }): Promise<any> {
    return http.get('/coach-sales/share-stats', params || {})
  },

  getReferralRewards(params: PageParams & { coachId?: number }): Promise<PageResult<any>> {
    return http.get('/coach-sales/referral-rewards', params)
  },

  auditReferralReward(id: number, data: { action: string; rewardAmount?: number; reason?: string }): Promise<any> {
    return http.post(`/coach-sales/referral-rewards/${id}/audit`, data)
  },

  sendBirthdayReminders(data?: { bizDate?: string }): Promise<any> {
    return http.post('/coach-sales/birthday-reminders/send', data || {})
  },

  getBirthdayReminderLogs(params: PageParams & { coachId?: number }): Promise<PageResult<any>> {
    return http.get('/coach-sales/birthday-reminders/logs', params)
  },
}

// ============= 订单管理 =============
export const orderApi = {
  // 获取订单列表
  getList(params: PageParams & { 
    keyword?: string
    status?: string
    type?: string
    startDate?: string
    endDate?: string 
  }): Promise<PageResult<Order>> {
    return http.get('/orders', params)
  },
  
  // 获取订单详情
  getDetail(id: number): Promise<Order> {
    return http.get(`/orders/${id}`)
  },
  
  // 申请退款
  refund(id: number, reason: string): Promise<void> {
    return http.post(`/orders/${id}/refund`, { reason })
  },
}

// ============= 财务报表 =============
export const financeApi = {
  // 获取财务统计
  getStats(params: { startDate: string; endDate: string }): Promise<FinanceStats> {
    return http.get('/finance/stats', params)
  },
  
  // 获取收入明细
  getRevenueList(params: PageParams & { startDate?: string; endDate?: string }): Promise<PageResult<any>> {
    return http.get('/finance/revenue', params)
  },
  
  // 获取支出明细
  getExpenseList(params: PageParams & { startDate?: string; endDate?: string }): Promise<PageResult<any>> {
    return http.get('/finance/expense', params)
  },
}

// ============= 店铺装修 =============
export const themeApi = {
  // 获取当前配置
  getConfig(): Promise<ThemeConfig> {
    return http.get('/theme/config')
  },
  
  // 保存配置
  saveConfig(data: Partial<ThemeConfig>): Promise<ThemeConfig & {
    auditId?: number
    auditStatus?: string
    autoAuditStatus?: string
    applied?: boolean
    message?: string
    config?: ThemeConfig
  }> {
    return http.put('/theme/config', data)
  },
  
  // 获取预设模板
  getTemplates(): Promise<{ id: string; name: string; preview: string }[]> {
    return http.get('/theme/templates')
  },
}

// ============= 店铺设置 =============
export interface BusinessHourDay {
  dayOfWeek: number
  enabled: boolean
  openTime: string
  closeTime: string
}

export interface BusinessHoursConfig {
  enabled: boolean
  days: BusinessHourDay[]
}

export const settingsApi = {
  // 获取设置
  getSettings(): Promise<StoreSettings> {
    return http.get('/settings')
  },
  
  // 更新设置
  updateSettings(data: Partial<StoreSettings>): Promise<void> {
    return http.put('/settings', data)
  },

  getBusinessHours(): Promise<BusinessHoursConfig> {
    return http.get('/settings/business-hours')
  },

  updateBusinessHours(data: BusinessHoursConfig): Promise<void> {
    return http.put('/settings/business-hours', data)
  },
  
  // 上传文件
  uploadFile(file: File, type: 'logo' | 'banner' | 'images'): Promise<{ url: string }> {
    const formData = new FormData()
    formData.append('file', file)
    // type 通过 query 参数传递，确保 multer destination 回调能读到
    return http.post(`/upload?type=${type}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },

  createSignedUploadUrl(path: string): Promise<{ url: string; expiresAt: number }> {
    return http.post('/upload/signed-url', { path })
  },
}

// ============= 热门活动管理 =============
export type ActivityThresholdType = 'NONE' | 'ACTIVE_MEMBER_CARD' | 'CARD_TEMPLATE' | 'TRAINING_COUNT'
export type ActivityApprovalMode = 'AUTO' | 'MANUAL'

export interface ActivityItem {
  id: number
  title: string
  coverImage: string
  coverImageRaw?: string
  description: string
  startTime?: string | null
  endTime?: string | null
  registrationStartTime?: string | null
  registrationEndTime?: string | null
  thresholdType: ActivityThresholdType
  thresholdConfig?: {
    templateIds?: number[]
    minCount?: number
  }
  maxParticipants?: number | null
  approvalMode?: ActivityApprovalMode
  paymentRequired?: boolean
  priceCents?: number
  sortOrder: number
  status: number
  registrationCount?: number
  pendingReviewCount?: number
  approvedCount?: number
  registeredCount?: number
  completedCount?: number
  cancelledCount?: number
  rejectedCount?: number
  paidCount?: number
  unpaidCount?: number
  createdAt: string
  updatedAt: string
}

export interface ActivityPayload {
  title: string
  coverImage?: string
  description?: string
  startTime?: string
  endTime?: string
  registrationStartTime?: string
  registrationEndTime?: string
  thresholdType?: ActivityThresholdType
  thresholdConfig?: Record<string, unknown>
  maxParticipants?: number | null
  approvalMode?: ActivityApprovalMode
  paymentRequired?: boolean
  priceCents?: number
  sortOrder?: number
  status?: number
}

export interface ActivityRegistrationItem {
  id: number
  activityId: number
  userId: number
  status: string
  paymentStatus: string
  paymentAmountCents: number
  paidAt?: string | null
  reviewedAt?: string | null
  reviewNote?: string | null
  registeredAt: string
  user?: {
    id: number
    nickname?: string
    phone?: string
    avatar?: string
  }
}

export const activityApi = {
  getList(params?: { keyword?: string; status?: number }): Promise<ActivityItem[]> {
    return http.get('/activities', params)
  },

  getDetail(id: number): Promise<ActivityItem> {
    return http.get(`/activities/${id}`)
  },

  create(data: ActivityPayload): Promise<ActivityItem> {
    return http.post('/activities', data)
  },

  update(id: number, data: ActivityPayload): Promise<ActivityItem> {
    return http.put(`/activities/${id}`, data)
  },

  updateStatus(id: number, status: number): Promise<ActivityItem> {
    return http.put(`/activities/${id}/status`, { status })
  },

  getRegistrations(id: number): Promise<ActivityRegistrationItem[]> {
    return http.get(`/activities/${id}/registrations`)
  },

  reviewRegistration(id: number, registrationId: number, action: 'APPROVE' | 'REJECT', reviewNote?: string): Promise<ActivityRegistrationItem> {
    return http.put(`/activities/${id}/registrations/${registrationId}/review`, { action, reviewNote })
  },

  completeRegistration(id: number, registrationId: number): Promise<ActivityRegistrationItem> {
    return http.put(`/activities/${id}/registrations/${registrationId}/complete`)
  },

  remove(id: number): Promise<void> {
    return http.delete(`/activities/${id}`)
  },
}

// ============= 课程拼团管理 =============
export interface CourseGroupRuleItem {
  id: number
  tenantId: number
  courseId: number
  groupPriceCents: number
  groupPrice: number
  requiredParticipants: number
  validMinutes: number
  maxGroups?: number | null
  soldGroups?: number
  successGroupCount?: number
  remainingGroups?: number | null
  soldOut?: boolean
  status: 'ACTIVE' | 'DISABLED'
  course?: {
    id: number
    name: string
    price: number
    coverImage?: string | null
    status: number
  }
}

export interface CourseGroupParticipantItem {
  id: number
  userId: number
  role: 'LEADER' | 'MEMBER'
  status: 'PAID' | 'REFUNDED' | 'CANCELLED'
  paidAmountCents: number
  paidAt?: string | null
  refundedAt?: string | null
  refundReason?: string | null
  user?: {
    id: number
    nickname?: string | null
    avatar?: string | null
  } | null
}

export interface CourseGroupSessionItem {
  id: number
  tenantId: number
  courseId: number
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED'
  requiredParticipants: number
  groupPriceCents: number
  groupPrice: number
  courseName: string
  expiresAt: string
  succeededAt?: string | null
  failedAt?: string | null
  cancelledAt?: string | null
  createdAt: string
  paidCount: number
  remainingCount: number
  participants: CourseGroupParticipantItem[]
}

export const courseGroupApi = {
  getRules(params?: { courseId?: number; status?: string }): Promise<CourseGroupRuleItem[]> {
    return http.get('/course-group-rules', params)
  },

  createRule(data: {
    courseId: number
    groupPriceCents: number
    requiredParticipants: number
    validMinutes: number
    maxGroups?: number | null
    status?: 'ACTIVE' | 'DISABLED'
  }): Promise<CourseGroupRuleItem> {
    return http.post('/course-group-rules', data)
  },

  updateRule(id: number, data: {
    courseId?: number
    groupPriceCents?: number
    requiredParticipants?: number
    validMinutes?: number
    maxGroups?: number | null
    status?: 'ACTIVE' | 'DISABLED'
  }): Promise<CourseGroupRuleItem> {
    return http.put(`/course-group-rules/${id}`, data)
  },

  updateRuleStatus(id: number, status: 'ACTIVE' | 'DISABLED'): Promise<CourseGroupRuleItem> {
    return http.put(`/course-group-rules/${id}/status`, { status })
  },

  getSessions(params?: { courseId?: number; status?: string }): Promise<CourseGroupSessionItem[]> {
    return http.get('/course-group-sessions/owner', params)
  },

  cancelSession(id: number, reason?: string): Promise<CourseGroupSessionItem> {
    return http.post(`/course-group-sessions/owner/${id}/cancel`, { reason })
  },
}

// ============= 训练档案管理 =============
export interface TrainingRecordImageItem {
  id: number
  uploaderRole: string
  imageUrl: string
  createdAt: string
}

export interface TrainingRecordItem {
  id: number
  userId: number
  coachId?: number | null
  courseName: string
  trainedAt: string
  location?: string | null
  memberNote?: string | null
  coachNote?: string | null
  source?: string
  status: string
  imageCount?: number
  user?: { id: number; nickname?: string; phone?: string; avatar?: string }
  coach?: { id: number; name?: string; avatar?: string }
  images?: TrainingRecordImageItem[]
}

export const trainingRecordApi = {
  getList(params?: {
    page?: number
    pageSize?: number
    keyword?: string
    userId?: number
    coachId?: number
    startDate?: string
    endDate?: string
  }): Promise<{ list: TrainingRecordItem[]; total: number; page: number; pageSize: number }> {
    return http.get('/training-records', params)
  },

  getDetail(id: number): Promise<TrainingRecordItem> {
    return http.get(`/training-records/${id}`)
  },

  update(id: number, data: { memberNote?: string; coachNote?: string; status?: 'ACTIVE' | 'ARCHIVED' }): Promise<TrainingRecordItem> {
    return http.put(`/training-records/${id}`, data)
  },

  archive(id: number): Promise<void> {
    return http.delete(`/training-records/${id}`)
  },

  deleteImage(id: number, imageId: number): Promise<void> {
    return http.delete(`/training-records/${id}/images/${imageId}`)
  },
}

// ============= 会员卡模板管理 =============
export const mallSettingsApi = {
  getSettings(): Promise<any> {
    return http.get('/mall/settings')
  },

  updateSettings(data: {
    supportExpress?: boolean
    orderNotice?: string
    afterSalePolicy?: string
    autoConfirmDays?: number
  }): Promise<any> {
    return http.put('/mall/settings', data)
  },
}

export interface MallCategory {
  id: number
  name: string
  sortOrder: number
  status: number
  createdAt: string
  updatedAt: string
}

export interface MallProduct {
  id: number
  categoryId: number | null
  name: string
  subtitle: string
  cover: string
  images: string[]
  detail: string
  type: 'PHYSICAL' | 'VIRTUAL'
  status: number
  sortOrder: number
  price: number
  marketPrice: number | null
  stock: number
  sales: number
  weight: number | null
  category?: MallCategory | null
  skuId?: number | null
  skus?: Array<{
    id: number
    skuCode: string
    name: string
    spec: string[]
    price: number
    marketPrice: number | null
    stock: number
    sales: number
    status: number
    weight: number | null
    createdAt: string
    updatedAt: string
  }>
  createdAt: string
  updatedAt: string
}

export interface MallProductPayload {
  categoryId?: number
  name: string
  subtitle?: string
  cover?: string
  images?: string[]
  detail?: string
  type?: 'PHYSICAL' | 'VIRTUAL'
  status?: number
  sortOrder?: number
  price: number
  marketPrice?: number
  stock: number
  sales?: number
  weight?: number
}

export interface MallOrderShipment {
  id: number
  company: string
  trackingNo: string
  remark: string
  shippedAt: string
  createdAt: string
  updatedAt: string
}

export interface MallOrderUser {
  id: number
  nickname: string
  phone: string
  avatar: string
}

export interface MallOrderItem {
  id: number
  productId: number
  skuId: number
  productName: string
  skuName: string
  cover: string
  price: number
  quantity: number
  totalAmount: number
  createdAt: string
}

export interface MallReview {
  id: number
  productId: number
  orderId: number
  orderItemId: number
  userId: number
  rating: number
  content: string
  status: number
  reply: string
  rejectReason?: string
  repliedAt?: string | null
  createdAt: string
  updatedAt: string
  skuName?: string
  product?: {
    id: number
    name: string
    cover: string
  } | null
  order?: {
    id: number
    orderNo: string
  } | null
  user?: {
    id: number
    nickname: string
    avatar: string
  } | null
}

export interface MallOrder {
  id: number
  orderNo: string
  status: 'PENDING_PAYMENT' | 'PAID' | 'CLOSED' | 'SHIPPED' | 'COMPLETED'
  totalAmount: number
  freightAmount: number
  discountAmount: number
  payAmount: number
  paymentMethod: string
  paymentNo: string
  couponId: number | null
  couponCode: string
  couponDiscountAmount: number
  pointsUsed: number
  pointDiscountAmount: number
  pointReward: number
  remark: string
  paidAt?: string | null
  closedAt?: string | null
  completedAt?: string | null
  createdAt: string
  updatedAt: string
  shipment?: MallOrderShipment | null
  user?: MallOrderUser
  address: {
    id?: number
    receiverName: string
    phone: string
    province: string
    city: string
    district: string
    detail: string
    postalCode?: string
    isDefault?: boolean
    fullAddress?: string
  } | null
  items: MallOrderItem[]
}

export const mallCategoryApi = {
  getList(): Promise<MallCategory[]> {
    return http.get('/mall/categories')
  },

  create(data: { name: string; sortOrder?: number; status?: number }): Promise<MallCategory> {
    return http.post('/mall/categories', data)
  },

  update(id: number, data: { name?: string; sortOrder?: number; status?: number }): Promise<MallCategory> {
    return http.put(`/mall/categories/${id}`, data)
  },

  remove(id: number): Promise<void> {
    return http.delete(`/mall/categories/${id}`)
  },
}

export const mallProductApi = {
  getList(params?: { categoryId?: number; status?: number; keyword?: string }): Promise<MallProduct[]> {
    return http.get('/mall/products', params)
  },

  getDetail(id: number): Promise<MallProduct> {
    return http.get(`/mall/products/${id}`)
  },

  create(data: MallProductPayload): Promise<MallProduct> {
    return http.post('/mall/products', data)
  },

  update(id: number, data: MallProductPayload): Promise<MallProduct> {
    return http.put(`/mall/products/${id}`, data)
  },

  remove(id: number): Promise<void> {
    return http.delete(`/mall/products/${id}`)
  },
}

export const mallOrderApi = {
  getList(params?: { status?: string; keyword?: string }): Promise<MallOrder[]> {
    return http.get('/mall/orders', params)
  },

  getDetail(id: number): Promise<MallOrder> {
    return http.get(`/mall/orders/${id}`)
  },

  ship(id: number, data: {
    company: string
    trackingNo: string
    remark?: string
    shippedAt?: string
  }): Promise<MallOrder> {
    return http.post(`/mall/orders/${id}/ship`, data)
  },

  close(id: number): Promise<MallOrder> {
    return http.post(`/mall/orders/${id}/close`)
  },
}

export const mallReviewApi = {
  getList(params?: { status?: number; keyword?: string }): Promise<MallReview[]> {
    return http.get('/mall/reviews', params)
  },

  audit(id: number, data: { status: number; rejectReason?: string }): Promise<MallReview> {
    return http.post(`/mall/reviews/${id}/audit`, data)
  },

  reply(id: number, data: { reply: string }): Promise<MallReview> {
    return http.post(`/mall/reviews/${id}/reply`, data)
  },
}

export interface CardTemplate {
  id: number
  name: string
  type: 'TIMES' | 'DURATION' | 'UNLIMITED'
  price: number | string
  originalPrice?: number | string
  times?: number
  days?: number
  description?: string
  status: number // 0下架 1上架
  commissionMode?: 'COACH_DEFAULT' | 'RATE' | 'FIXED' | 'NONE'
  commissionRate?: number | string | null
  commissionAmount?: number | string | null
  createdAt: string
}

export const cardTemplateApi = {
  // 获取会员卡模板列表
  getList(params?: { status?: number; type?: string }): Promise<CardTemplate[]> {
    return http.get('/member/template/list', params)
  },
  
  // 创建会员卡模板
  create(data: Partial<CardTemplate>): Promise<CardTemplate> {
    return http.post('/member/template', data)
  },
  
  // 更新会员卡模板
  update(id: number, data: Partial<CardTemplate>): Promise<CardTemplate> {
    return http.put(`/member/template/${id}`, data)
  },
  
  // 删除会员卡模板
  remove(id: number): Promise<void> {
    return http.delete(`/member/template/${id}`)
  },
}

// ============= 主营业务板块 =============
export interface ServiceSection {
  id: number
  name: string
  description?: string
  coverImage?: string
  detailContent?: string
  relatedCourses?: number[]
  relatedCoaches?: number[]
  sortOrder: number
  status: number
  createdAt: string
  courses?: { id: number; name: string; coverImage: string; price: number }[]
  coaches?: { id: number; name: string; avatar: string; specialty: string }[]
}

export const serviceApi = {
  // 获取业务板块列表
  getList(includeDisabled = true): Promise<ServiceSection[]> {
    return http.get('/service', { includeDisabled: includeDisabled.toString() })
  },
  
  // 获取业务板块详情
  getDetail(id: number): Promise<ServiceSection> {
    return http.get(`/service/${id}`)
  },
  
  // 创建业务板块
  create(data: Partial<ServiceSection>): Promise<ServiceSection> {
    return http.post('/service', data)
  },
  
  // 更新业务板块
  update(id: number, data: Partial<ServiceSection>): Promise<ServiceSection> {
    return http.put(`/service/${id}`, data)
  },
  
  // 删除业务板块
  remove(id: number): Promise<void> {
    return http.delete(`/service/${id}`)
  },
}

// ============= 优惠券管理 =============
export const couponApi = {
  getRules(): Promise<any[]> { return http.get('/coupon/rules') },
  createRule(data: any): Promise<any> { return http.post('/coupon/rules', data) },
  updateRule(id: number, data: any): Promise<any> { return http.put(`/coupon/rules/${id}`, data) },
  deleteRule(id: number): Promise<void> { return http.delete(`/coupon/rules/${id}`) },
  toggleRule(id: number, isEnabled: boolean): Promise<any> { return http.put(`/coupon/rules/${id}/toggle`, { isEnabled }) },
  issueCoupon(data: any): Promise<any> { return http.post('/coupon/issue', data) },
  batchIssue(data: any): Promise<any> { return http.post('/coupon/issue/batch', data) },
  getCoupons(params?: any): Promise<any> { return http.get('/coupon/list', params) },
  getPointStats(): Promise<any> { return http.get('/coupon/points/stats') },
  getPointRules(): Promise<any[]> { return http.get('/coupon/points/rules') },
  updatePointRule(eventType: string, data: any): Promise<any> { return http.put(`/coupon/points/rules/${eventType}`, data) },
  togglePointRule(eventType: string, isEnabled: boolean): Promise<any> {
    return http.put(`/coupon/points/rules/${eventType}/toggle`, { isEnabled })
  },
  getPointRecords(params?: any): Promise<any> { return http.get('/coupon/points/records', params) },
  getPointReports(): Promise<any> { return http.get('/coupon/points/reports') },
  adjustPoints(userId: number, points: number, description: string): Promise<any> {
    return http.post('/coupon/points/adjust', { userId, points, description })
  },
  getPointRedeemItems(params?: any): Promise<any[]> { return http.get('/coupon/points/redeem-items', params) },
  createPointRedeemItem(data: any): Promise<any> { return http.post('/coupon/points/redeem-items', data) },
  updatePointRedeemItem(id: number, data: any): Promise<any> { return http.put(`/coupon/points/redeem-items/${id}`, data) },
  togglePointRedeemItem(id: number, status: number): Promise<any> {
    return http.put(`/coupon/points/redeem-items/${id}/toggle`, { status })
  },
}

// ============= 意见反馈 =============
export const feedbackApi = {
  getList(params?: any): Promise<any> { return http.get('/feedback', params) },
  getStats(): Promise<any> { return http.get('/feedback/stats') },
  getDetail(id: number): Promise<any> { return http.get(`/feedback/${id}`) },
  reply(id: number, reply: string): Promise<any> { return http.post(`/feedback/${id}/reply`, { reply }) },
  updateStatus(id: number, status: number): Promise<any> { return http.put(`/feedback/${id}/status`, { status }) },
}

export const bookingSettingsApi = {
  getRules(): Promise<Record<string, any>> {
    return http.get('/settings/booking-rules')
  },

  updateRules(data: Record<string, any>): Promise<void> {
    return http.put('/settings/booking-rules', data)
  },
}

