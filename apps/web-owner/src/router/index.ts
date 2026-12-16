import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/store/user'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: () => import('@/components/Layout/MainLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '数据概览', icon: 'DataAnalysis', roles: ['OWNER'] },
      },
      {
        path: 'member',
        name: 'Member',
        component: () => import('@/views/member/index.vue'),
        meta: { title: '会员管理', icon: 'User', roles: ['OWNER'] },
      },
      {
        path: 'member/:id',
        name: 'MemberDetail',
        component: () => import('@/views/member/detail.vue'),
        meta: { title: '会员详情', hidden: true, roles: ['OWNER'] },
      },
      {
        path: 'card',
        name: 'Card',
        component: () => import('@/views/card/index.vue'),
        meta: { title: '会员卡管理', icon: 'Wallet', roles: ['OWNER'] },
      },
      {
        path: 'course',
        name: 'Course',
        component: () => import('@/views/course/index.vue'),
        meta: { title: '课程管理', icon: 'Calendar', roles: ['OWNER'] },
      },
      {
        path: 'course-group',
        name: 'CourseGroup',
        component: () => import('@/views/course-group/index.vue'),
        meta: { title: '拼团管理', icon: 'Ticket', roles: ['OWNER'] },
      },
      {
        path: 'schedule-rules',
        name: 'ScheduleRules',
        component: () => import('@/views/schedule-rules/index.vue'),
        meta: { title: '固定排课规则', icon: 'Calendar', roles: ['OWNER'] },
      },
      {
        path: 'schedule-dashboard',
        name: 'ScheduleDashboard',
        component: () => import('@/views/schedule-dashboard/index.vue'),
        meta: { title: '排课驾驶舱', icon: 'DataAnalysis', roles: ['OWNER'] },
      },
      {
        path: 'coach',
        name: 'Coach',
        component: () => import('@/views/coach/index.vue'),
        meta: { title: '教练管理', icon: 'Avatar', roles: ['OWNER'] },
      },
      {
        path: 'coach/profile-audit',
        name: 'CoachProfileAudit',
        component: () => import('@/views/coach/profile-audit.vue'),
        meta: { title: '简介审核', icon: 'Document', roles: ['OWNER'] },
      },
      {
        path: 'coach/schedule-change-requests',
        name: 'CoachScheduleChangeRequests',
        component: () => import('@/views/coach/schedule-change-requests.vue'),
        meta: { title: '调课申请', icon: 'Switch', roles: ['OWNER'] },
      },
      {
        path: 'order',
        name: 'Order',
        component: () => import('@/views/order/index.vue'),
        meta: { title: '订单管理', icon: 'ShoppingCart', roles: ['OWNER'] },
      },
      {
        path: 'mall',
        name: 'Mall',
        component: () => import('@/views/mall/index.vue'),
        meta: { title: '商城中心', icon: 'ShoppingCart', roles: ['OWNER'] },
      },
      {
        path: 'activity',
        name: 'Activity',
        component: () => import('@/views/activity/index.vue'),
        meta: { title: '热门活动', icon: 'Calendar', roles: ['OWNER'] },
      },
      {
        path: 'training-record',
        name: 'TrainingRecord',
        component: () => import('@/views/training-record/index.vue'),
        meta: { title: '训练档案', icon: 'Document', roles: ['OWNER'] },
      },
      {
        path: 'finance',
        name: 'Finance',
        component: () => import('@/views/finance/index.vue'),
        meta: { title: '财务报表', icon: 'Money', roles: ['OWNER'] },
      },
      {
        path: 'service',
        name: 'Service',
        component: () => import('@/views/service/index.vue'),
        meta: { title: '业务板块', icon: 'Grid', roles: ['OWNER'] },
      },
      {
        path: 'theme',
        name: 'Theme',
        component: () => import('@/views/theme/index.vue'),
        meta: { title: '店铺装修', icon: 'Brush', roles: ['OWNER'] },
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/settings/index.vue'),
        meta: { title: '店铺设置', icon: 'Setting', roles: ['OWNER'] },
      },
      {
        path: 'coupon',
        name: 'Coupon',
        component: () => import('@/views/coupon/index.vue'),
        meta: { title: '优惠券管理', icon: 'Ticket', roles: ['OWNER'] },
      },
      {
        path: 'feedback',
        name: 'Feedback',
        component: () => import('@/views/feedback/index.vue'),
        meta: { title: '意见反馈', icon: 'ChatDotSquare', roles: ['OWNER'] },
      },
      {
        path: 'withdraw',
        name: 'Withdraw',
        component: () => import('@/views/withdraw/index.vue'),
        meta: { title: '提现审核', icon: 'Money', roles: ['OWNER'] },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  document.title = `${to.meta.title || '跃顶'} - 商家管理后台`

  if (to.meta.public) {
    next()
    return
  }

  const userStore = useUserStore()
  if (!userStore.isLoggedIn) {
    next({ path: '/login', query: { redirect: to.fullPath } })
    return
  }

  const roles = to.meta.roles as string[] | undefined
  if (roles && roles.length > 0 && !userStore.hasPermission(roles)) {
    next('/dashboard')
    return
  }

  next()
})

export default router

export function getMenuRoutes(): RouteRecordRaw[] {
  const mainRoute = routes.find((route) => route.path === '/')
  if (!mainRoute?.children) return []
  return mainRoute.children.filter((route) => !route.meta?.hidden)
}
