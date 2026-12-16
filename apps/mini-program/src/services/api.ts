const DEFAULT_API_BASE_URL = 'http://127.0.0.1:3000/api'

function readRuntimeApiBaseUrl(): string {
  return import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
}

export const API_BASE_URL = readRuntimeApiBaseUrl()

export function getApiBaseUrl(): string {
  return String(readRuntimeApiBaseUrl()).replace(/\/+$/, '')
}

export function getApiOrigin(): string {
  return getApiBaseUrl().replace(/\/api$/, '')
}

export function resolveApiUrl(path: string): string {
  if (!path) return getApiBaseUrl()
  if (/^https?:\/\//.test(path)) return path
  return `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
}

export const API = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    WECHAT_PHONE: '/auth/wechat-phone',
    REFRESH: '/auth/refresh',
    PROFILE: '/auth/profile',
    LOGOUT: '/auth/logout',
  },
  THEME: {
    CURRENT: '/theme/current',
    PUBLIC: '/theme/public',
    UPDATE: '/theme',
  },
  COURSE: {
    LIST: '/course/public/schedule',
    DETAIL: (id: number) => `/course/public/schedule/${id}`,
    BOOK: '/booking',
    PUBLIC_SCHEDULE: '/course/public/schedule',
  },
  COURSE_GROUP: {
    PUBLIC_RULE: (courseId: number) => `/course-group-public/courses/${courseId}/rule`,
    CREATE_SESSION: (courseId: number) => `/course-group-sessions/courses/${courseId}`,
    SESSION_DETAIL: (id: number) => `/course-group-sessions/${id}`,
    JOIN_SESSION: (id: number) => `/course-group-sessions/${id}/join`,
    MY_SESSIONS: '/course-group-sessions/my',
    MY_ENTITLEMENTS: '/course-group-entitlements/my',
  },
  ACTIVITY: {
    PUBLIC_LIST: '/activities/my/public',
    PUBLIC_DETAIL: (id: number) => `/activities/my/public/${id}`,
    REGISTER: (id: number) => `/activities/${id}/register`,
    CANCEL: (id: number) => `/activities/${id}/cancel`,
    PAY: (id: number) => `/activities/${id}/pay`,
  },
  TRAINING_RECORD: {
    MY_LIST: '/training-records/my',
    MY_CREATE: '/training-records/my',
    MY_DETAIL: (id: number) => `/training-records/my/${id}`,
    MY_NOTE: (id: number) => `/training-records/my/${id}/note`,
    MY_IMAGES: (id: number) => `/training-records/my/${id}/images`,
    MY_IMAGE: (id: number, imageId: number) => `/training-records/my/${id}/images/${imageId}`,
    COACH_LIST: '/coach/my/training-records',
    COACH_DETAIL: (id: number) => `/coach/my/training-records/${id}`,
    COACH_NOTE: (id: number) => `/coach/my/training-records/${id}/note`,
    COACH_IMAGES: (id: number) => `/coach/my/training-records/${id}/images`,
    COACH_IMAGE: (id: number, imageId: number) => `/coach/my/training-records/${id}/images/${imageId}`,
  },
  TRAINING_PLAN: {
    MY_LIST: '/training-plans/my',
    MY_DETAIL: (id: number) => `/training-plans/my/${id}`,
    COACH_LIST: '/coach/my/training-plans',
    COACH_DETAIL: (id: number) => `/coach/my/training-plans/${id}`,
    COACH_CREATE: '/coach/my/training-plans',
    COACH_UPDATE: (id: number) => `/coach/my/training-plans/${id}`,
    COACH_TEMPLATE_LIST: '/coach/my/training-plans/templates',
    COACH_TEMPLATE_CREATE: '/coach/my/training-plans/templates',
    COACH_TEMPLATE_USE: (id: number) => `/coach/my/training-plans/templates/${id}/use`,
    COACH_TEMPLATE_DELETE: (id: number) => `/coach/my/training-plans/templates/${id}`,
  },
  AGREEMENT: {
    PUBLIC_DETAIL: (type: string) => `/agreements/public/${type}`,
  },
  BOOKING: {
    LIST: '/booking/my',
    DETAIL: (id: number) => `/booking/${id}`,
    CANCEL: (id: number) => `/booking/${id}/cancel`,
    VERIFY_CODE: (id: number) => `/booking/${id}/verify-code`,
  },
  CARD: {
    LIST: '/member/my-cards',
    DETAIL: (id: number) => `/member/my-cards/${id}`,
  },
  USER: {
    INFO: '/auth/profile',
    UPDATE: '/auth/profile',
  },
  COACH: {
    PUBLIC_LIST: '/coach/public-list',
    PUBLIC_DETAIL: (id: number) => `/coach/public/${id}`,
    PROFILE: '/coach/my-profile',
    WORKBENCH_STATS: '/coach/stats',
    STATS: '/coach/stats',
    SCHEDULE: '/coach/my-schedule',
    SCHEDULE_DETAIL_LIST: '/coach/schedule',
    MY_COURSES: '/coach/my-courses',
    STUDENTS: '/coach/my/customers',
    STUDENT_DETAIL: (studentUserId: number) => `/coach/my/customers/${studentUserId}`,
    UPDATE_STUDENT_PROFILE: (studentUserId: number) => `/coach/my/customers/${studentUserId}/profile`,
    HISTORICAL_STUDENTS: '/coach/my/historical-customers',
    HISTORICAL_STUDENT_DETAIL: (studentUserId: number) => `/coach/my/historical-customers/${studentUserId}`,
    CUSTOMER_REMINDERS: '/coach/my/customer-reminders',
    SALES_SUMMARY: '/coach/my/sales-summary',
    SALES_GROWTH: '/coach/my/sales-growth',
    REFERRAL_REWARDS: '/coach/my/referral-rewards',
    CARD_TEMPLATES: '/coach/my/card-templates',
    CARD_SALE_LINKS: '/coach/my/card-sale-links',
    DISABLE_CARD_SALE_LINK: (id: number) => `/coach/my/card-sale-links/${id}/disable`,
    CARD_SALE_LINK_SHARE: (id: number) => `/coach/my/card-sale-links/${id}/share`,
    CARD_SALE_LINK_ASSETS: (id: number) => `/coach/my/card-sale-links/${id}/assets`,
    VERIFY_CODE: '/coach/verify-code',
    ADD_FOLLOW_UP: (studentUserId: number) => `/coach/my/customers/${studentUserId}/follow-ups`,
    EARNINGS: '/coach/earnings',
    WITHDRAW_INFO: '/coach/my-withdraws',
    WITHDRAW_RECORDS: '/coach/my-withdraws',
    REQUEST_WITHDRAW: '/coach/withdraw',
    UPDATE_PROFILE: '/coach/profile/submit',
    COURSE_DETAIL: (courseId: number) => `/coach/my-courses/${courseId}`,
    COURSE_STUDENTS: (courseId: number) => `/coach/my-courses/${courseId}/students`,
    RESCHEDULE_SCHEDULE: (scheduleId: number) => `/coach/my-schedule/${scheduleId}/reschedule`,
    SUSPEND_SCHEDULE: (scheduleId: number) => `/coach/my-schedule/${scheduleId}/suspend`,
    SUBSTITUTE_SCHEDULE: (scheduleId: number) => `/coach/my-schedule/${scheduleId}/substitute`,
    CREATE_CHANGE_REQUEST: '/coach/my-schedule/change-request',
    CHANGE_REQUESTS: '/coach/my-schedule/change-requests',
  },
  COUPON: {
    MY: '/coupon/my',
    MY_POINTS: '/coupon/my/points',
    CHECK_IN: '/coupon/my/check-in',
    MY_TASKS: '/coupon/my/tasks',
    REDEEM_RULES: '/coupon/redeem-rules',
    REDEEM: (id: number) => `/coupon/redeem/${id}`,
    POINT_REDEEM_ITEMS: '/coupon/my/redeem-items',
    POINT_REDEEM_ORDERS: '/coupon/my/redeem-orders',
    POINT_REDEEM: (id: number) => `/coupon/my/redeem-items/${id}`,
  },
  MALL: {
    PUBLIC_CONFIG: '/mall/public/config',
    PUBLIC_CATEGORIES: '/mall/public/categories',
    PUBLIC_PRODUCTS: '/mall/public/products',
    PUBLIC_PRODUCT_DETAIL: (id: number) => `/mall/public/products/${id}`,
    PUBLIC_PRODUCT_REVIEWS: (id: number) => `/mall/public/products/${id}/reviews`,
    CART: '/mall/cart',
    CART_ITEM: (id: number) => `/mall/cart/${id}`,
    ADDRESSES: '/mall/my/addresses',
    ADDRESS_ITEM: (id: number) => `/mall/my/addresses/${id}`,
    ORDER_PREVIEW: '/mall/orders/preview',
    ORDERS: '/mall/orders',
    ORDER_MOCK_PAY: (id: number) => `/mall/orders/${id}/mock-pay`,
    MY_ORDERS: '/mall/my/orders',
    MY_ORDER_DETAIL: (id: number) => `/mall/my/orders/${id}`,
    ORDER_CONFIRM_RECEIPT: (id: number) => `/mall/my/orders/${id}/confirm-receipt`,
    ORDER_REVIEW: (id: number) => `/mall/my/orders/${id}/reviews`,
  },
  UPLOAD: {
    IMAGE: '/upload/image',
    VIDEO: '/upload/video',
    FILE: '/upload/file',
  },
}

export default API
