/**
 * 文件路径: src/utils/navigation.ts
 * 功能: 小程序导航工具函数
 */

/**
 * 安全返回上一页
 * 如果页面栈只有一页，则跳转到首页
 */
export const safeNavigateBack = (fallbackUrl?: string) => {
  try {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      uni.navigateBack({ delta: 1 })
      return
    }
  } catch (e) {
    // getCurrentPages 不可用时直接走 fallback
  }
  {
    // 页面栈只有一页或无法获取，跳转到首页或指定页面
    const fallback = fallbackUrl || '/pages/user/home/index'
    // 页面栈只有一页，跳转到首页或指定页面
    const url = fallback
    const userTabBarPages = [
      '/pages/user/home/index',
      '/pages/user/course-list/index',
      '/pages/user/my-bookings/index',
      '/pages/user/profile/index',
    ]

    const coachRootPages = [
      '/pages/coach/workbench/index',
      '/pages/coach/schedule/index',
      '/pages/coach/students/index',
      '/pages/coach/profile/index',
    ]

    if (userTabBarPages.some(tab => url.includes(tab))) {
      uni.switchTab({ url })
    } else if (coachRootPages.some(tab => url.includes(tab))) {
      uni.reLaunch({ url })
    } else {
      uni.redirectTo({ url })
    }
  }
}

/**
 * 同步微信自定义 tabBar 的选中状态
 */
export const syncCustomTabBar = (selected: number) => {
  // #ifdef MP-WEIXIN
  try {
    if (typeof getCurrentPages !== 'function') return
    const pages = getCurrentPages()
    const currentPage = pages[pages.length - 1] as any
    currentPage?.getTabBar?.()?.init?.(selected)
  } catch (e) {}
  // #endif
}

/**
 * 确保参数为字符串类型的数字
 * 用于传递给后端需要 numeric string 的参数
 */
export const toNumericString = (value: any): string => {
  if (value === null || value === undefined || value === '') {
    return ''
  }
  return String(value)
}

/**
 * 确保参数为数字类型（用于需要 number 的场景）
 */
export const toNumber = (value: any): number => {
  if (value === null || value === undefined || value === '') {
    return 0
  }
  const num = Number(value)
  return isNaN(num) ? 0 : num
}

/**
 * 获取 tenantId（确保为字符串）
 */
export const getTenantId = (): string => {
  const tenantId = uni.getStorageSync('tenantId')
  return tenantId ? String(tenantId) : ''
}

/**
 * 获取 token
 */
export const getToken = (): string => {
  return uni.getStorageSync('token') || ''
}

