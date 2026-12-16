import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import type {
  PageParams,
  PageResult,
  Tenant,
  TenantApplication,
  SubscriptionPlan,
  ThemeAudit,
  AuditLog,
  PlatformFinance,
  DashboardStats,
  PlatformUser,
  TenantCoachUser,
  TenantMemberUser,
  TenantUserGroup,
  DigitalTrainingPlan,
  PlatformAgreement,
  CourseGroupReport,
  AgreementType,
  LoginParams,
  LoginResult,
} from '@/types'

// 创建 axios 实例
const http: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
})

// 请求拦截器 - 确保每次请求都带上Token
http.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // 每次请求实时从 localStorage 读取 Token
    const token = localStorage.getItem('platform_token')
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    
    // 注入当前选中的商户ID（用于模拟查看）
    const tenantData = localStorage.getItem('platform_current_tenant')
    if (tenantData) {
      try {
        const tenant = JSON.parse(tenantData)
        if (tenant?.id) {
          config.headers['X-Tenant-Id'] = String(tenant.id)
        }
      } catch (e) {
        // ignore
      }
    }
    
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
http.interceptors.response.use(
  (response: AxiosResponse) => {
    return response.data
  },
  (error) => {
    const status = error.response?.status
    
    if (status === 401) {
      localStorage.removeItem('platform_token')
      localStorage.removeItem('platform_user')
      // 避免登录页循环跳转
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login'
      }
    } else if (status === 403) {
      // 检查是否有Token
      const token = localStorage.getItem('platform_token')
      if (!token) {
        ElMessage.error('请先登录')
        window.location.href = '/login'
      } else {
        ElMessage.error('无权限访问该功能')
      }
    } else {
      ElMessage.error(error.response?.data?.message || '请求失败')
    }
    return Promise.reject(error)
  }
)

// ============== 认证 API ==============
export const authApi = {
  login: (data: LoginParams): Promise<LoginResult> =>
    http.post('/platform/auth/login', data),
  
  logout: (): Promise<void> =>
    http.post('/platform/auth/logout'),
  
  getProfile: (): Promise<PlatformUser> =>
    http.get('/platform/auth/profile'),

  changePassword: (data: { currentPassword: string; newPassword: string }): Promise<{ success: true }> =>
    http.put('/platform/user/password', data),
}

// ============== Dashboard API ==============
export const dashboardApi = {
  getOverview: (): Promise<DashboardStats> =>
    http.get('/platform/dashboard/overview'),
  
  getTenantGrowth: (): Promise<any> =>
    http.get('/platform/dashboard/tenant-growth'),
  
  getRevenueStats: (): Promise<any> =>
    http.get('/platform/dashboard/revenue-stats'),
  
  getPendingTasks: (): Promise<any> =>
    http.get('/platform/dashboard/pending-tasks'),
}

// ============== 商户管理 API ==============
export const tenantApi = {
  getList: (params?: PageParams & { status?: number; keyword?: string }): Promise<PageResult<Tenant>> =>
    http.get('/platform/tenant', { params }),
  
  getById: (id: number): Promise<Tenant> =>
    http.get(`/platform/tenant/${id}`),
  
  create: (data: Partial<Tenant>): Promise<Tenant> =>
    http.post('/platform/tenant', data),
  
  update: (id: number, data: Partial<Tenant>): Promise<Tenant> =>
    http.put(`/platform/tenant/${id}`, data),

  updateFeatures: (id: number, data: Partial<Pick<Tenant, 'mallEnabled' | 'scheduleExportEnabled' | 'trainingPlanEnabled' | 'activityEnabled' | 'courseGroupEnabled'>>): Promise<Tenant> =>
    http.put(`/platform/tenant/${id}/features`, data),
  
  updateStatus: (id: number, status: number): Promise<void> =>
    http.put(`/platform/tenant/${id}/status`, { status }),
  
  delete: (id: number): Promise<void> =>
    http.delete(`/platform/tenant/${id}`),
  
  // 入驻申请
  getApplications: (params?: PageParams & { status?: number }): Promise<PageResult<TenantApplication>> =>
    http.get('/platform/tenant/applications', { params }),
  
  reviewApplication: (id: number, data: { approved: boolean; rejectReason?: string }): Promise<void> =>
    http.put(`/platform/tenant/applications/${id}/audit`, data),
}

// ============== 主题审核 API ==============
export const themeAuditApi = {
  getList: (params?: PageParams & {
    status?: string
    tenantId?: number
    auditType?: string
    autoAuditStatus?: string
  }): Promise<PageResult<ThemeAudit>> =>
    http.get('/platform/theme-audit', { params }),
  
  getById: (id: number): Promise<ThemeAudit> =>
    http.get(`/platform/theme-audit/${id}`),
  
  approve: (id: number): Promise<void> =>
    http.put(`/platform/theme-audit/${id}/approve`),
  
  reject: (id: number, reason: string): Promise<void> =>
    http.put(`/platform/theme-audit/${id}/reject`, { reason }),
  
  getPendingCount: (): Promise<number> =>
    http.get('/platform/theme-audit/pending-count'),
}

// ============== 订阅套餐 API ==============
export const subscriptionApi = {
  getPlans: (params?: PageParams): Promise<PageResult<SubscriptionPlan>> =>
    http.get('/platform/subscription/plans', { params }),
  
  getPlanById: (id: number): Promise<SubscriptionPlan> =>
    http.get(`/platform/subscription/plans/${id}`),
  
  createPlan: (data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> =>
    http.post('/platform/subscription/plans', data),
  
  updatePlan: (id: number, data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> =>
    http.put(`/platform/subscription/plans/${id}`, data),
  
  deletePlan: (id: number): Promise<void> =>
    http.delete(`/platform/subscription/plans/${id}`),
  
  // 订阅记录
  getRecords: (params?: PageParams & { tenantId?: number }): Promise<PageResult<any>> =>
    http.get('/platform/subscription/records', { params }),
}

// ============== 审计日志 API ==============
export const auditLogApi = {
  getList: (params?: PageParams & {
    tenantId?: number
    userId?: number
    action?: string
    module?: string
    startDate?: string
    endDate?: string
  }): Promise<PageResult<AuditLog>> =>
    http.get('/platform/audit-log', { params }),
  
  getById: (id: number): Promise<AuditLog> =>
    http.get(`/platform/audit-log/${id}`),
  
  export: (params?: any): Promise<Blob> =>
    http.get('/platform/audit-log/export', { params, responseType: 'blob' }),
}

// ============== 平台财务 API ==============
export const financeApi = {
  getList: (params?: PageParams & {
    type?: string
    direction?: string
    tenantId?: number
    startDate?: string
    endDate?: string
  }): Promise<PageResult<PlatformFinance>> =>
    http.get('/platform/finance', { params }),
  
  getStats: (params?: { startDate?: string; endDate?: string }): Promise<{
    totalIncome: number
    totalExpense: number
    netIncome: number
  }> =>
    http.get('/platform/finance/stats', { params }),
  
  getMonthly: (months?: number): Promise<any[]> =>
    http.get('/platform/finance/monthly', { params: { months } }),
  
  export: (params?: any): Promise<Blob> =>
    http.get('/platform/finance/export', { params, responseType: 'blob' }),
}

// ============== 用户管理 API ==============
export const userApi = {
  getList: (params?: PageParams & {
    role?: string
    tenantId?: number
    keyword?: string
  }): Promise<PageResult<PlatformUser>> =>
    http.get('/platform/user', { params }),
  
  getById: (id: number): Promise<PlatformUser> =>
    http.get(`/platform/user/${id}`),
  
  updateStatus: (id: number, status: number): Promise<void> =>
    http.put(`/platform/user/${id}/status`, { status }),
  
  resetPassword: (id: number, password: string): Promise<{ id: number; phone: string; password: string }> =>
    http.put(`/platform/user/${id}/reset-password`, { password }),

  getTenantGroups: (params?: PageParams & { keyword?: string; status?: number }): Promise<PageResult<TenantUserGroup>> =>
    http.get('/platform/user/tenants', { params }),

  getTenantCoaches: (tenantId: number, params?: PageParams & { keyword?: string; status?: number }): Promise<PageResult<TenantCoachUser>> =>
    http.get(`/platform/user/tenants/${tenantId}/coaches`, { params }),

  getTenantMembers: (tenantId: number, params?: PageParams & { keyword?: string; status?: number }): Promise<PageResult<TenantMemberUser>> =>
    http.get(`/platform/user/tenants/${tenantId}/members`, { params }),
}

// ============== 数字资产 API ==============
export const digitalAssetApi = {
  getTrainingPlans: (params?: PageParams & {
    tenantId?: number
    coachId?: number
    courseId?: number
    status?: 'ACTIVE' | 'ARCHIVED'
    keyword?: string
  }): Promise<PageResult<DigitalTrainingPlan>> =>
    http.get('/platform/digital-assets/training-plans', { params }),
}

// ============== 协议管理 API ==============
export const courseGroupReportApi = {
  getReport: (params?: {
    tenantId?: number
    startDate?: string
    endDate?: string
  }): Promise<CourseGroupReport> =>
    http.get('/platform/course-groups/report', { params }),
}

export const agreementApi = {
  getList: (): Promise<PlatformAgreement[]> =>
    http.get('/platform/agreements'),

  getByType: (type: AgreementType): Promise<PlatformAgreement> =>
    http.get(`/platform/agreements/${type}`),

  update: (type: AgreementType, data: Pick<PlatformAgreement, 'title' | 'content' | 'version' | 'status'>): Promise<PlatformAgreement> =>
    http.put(`/platform/agreements/${type}`, data),
}

// ============== 文件访问 API ==============
export const uploadApi = {
  createSignedUploadUrl: (path: string, expiresInSeconds = 300): Promise<{ url: string; expiresAt: number }> =>
    http.post('/upload/signed-url', { path, expiresInSeconds }),
}

export default http



