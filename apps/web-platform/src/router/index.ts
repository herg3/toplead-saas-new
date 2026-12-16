import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: () => import('@/components/Layout/index.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '平台概览', icon: 'DataBoard' },
      },
      {
        path: 'tenant',
        name: 'TenantList',
        component: () => import('@/views/tenant/index.vue'),
        meta: { title: '商户管理', icon: 'OfficeBuilding' },
      },
      {
        path: 'tenant/application',
        name: 'TenantApplication',
        component: () => import('@/views/tenant/application.vue'),
        meta: { title: '入驻申请', icon: 'DocumentAdd' },
      },
      {
        path: 'user',
        name: 'UserList',
        component: () => import('@/views/user/index.vue'),
        meta: { title: '用户管理', icon: 'User' },
      },
      {
        path: 'digital-assets',
        name: 'DigitalAssets',
        component: () => import('@/views/digital-assets/index.vue'),
        meta: { title: '数字资产管理', icon: 'Collection' },
      },
      {
        path: 'course-group-report',
        name: 'CourseGroupReport',
        component: () => import('@/views/course-group-report/index.vue'),
        meta: { title: '课程拼团报表', icon: 'TrendCharts' },
      },
      {
        path: 'agreement',
        name: 'Agreement',
        component: () => import('@/views/agreement/index.vue'),
        meta: { title: '协议管理', icon: 'DocumentChecked' },
      },
      {
        path: 'theme-audit',
        name: 'ThemeAudit',
        component: () => import('@/views/theme-audit/index.vue'),
        meta: { title: '主题审核', icon: 'Picture' },
      },
      {
        path: 'subscription',
        name: 'Subscription',
        component: () => import('@/views/subscription/index.vue'),
        meta: { title: '订阅管理', icon: 'Ticket' },
      },
      {
        path: 'subscription/plan',
        name: 'SubscriptionPlan',
        component: () => import('@/views/subscription/plan.vue'),
        meta: { title: '套餐设置', icon: 'PriceTag' },
      },
      {
        path: 'finance',
        name: 'Finance',
        component: () => import('@/views/finance/index.vue'),
        meta: { title: '平台财务', icon: 'Money' },
      },
      {
        path: 'audit-log',
        name: 'AuditLog',
        component: () => import('@/views/audit-log/index.vue'),
        meta: { title: '审计日志', icon: 'Document' },
      },
      {
        path: 'system',
        name: 'System',
        component: () => import('@/views/system/index.vue'),
        meta: { title: '系统设置', icon: 'Setting' },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// 路由守卫 - 检查登录状态
router.beforeEach((to, _from, next) => {
  document.title = `${to.meta.title || '平台管理'} - 跃顶`
  
  // 公开页面直接放行
  if (to.meta.public) {
    next()
    return
  }
  
  // 每次路由切换时实时检查 localStorage 中的 token
  const token = localStorage.getItem('platform_token')
  const userStr = localStorage.getItem('platform_user')
  
  if (!token) {
    next('/login')
    return
  }
  
  // 检查用户角色
  if (userStr) {
    try {
      const user = JSON.parse(userStr)
      if (user.role !== 'PLATFORM') {
        localStorage.removeItem('platform_token')
        localStorage.removeItem('platform_user')
        next('/login')
        return
      }
    } catch (e) {
      localStorage.removeItem('platform_token')
      localStorage.removeItem('platform_user')
      next('/login')
      return
    }
  }
  
  next()
})

export default router
