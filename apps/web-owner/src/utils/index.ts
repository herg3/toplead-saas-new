import dayjs from 'dayjs'

export function formatDate(date: string | Date | null, format = 'YYYY-MM-DD'): string {
  if (!date) return '-'
  return dayjs(date).format(format)
}

export function formatDateTime(date: string | Date | null): string {
  if (!date) return '-'
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss')
}

export function formatMoney(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0)
  return `￥${Number.isFinite(value) ? value.toFixed(2) : '0.00'}`
}

export function formatPhone(phone: string): string {
  if (!phone || phone.length !== 11) return phone
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
}

export function formatPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`
}

export function formatNumber(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function calcChangeRate(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0
  return ((current - previous) / previous) * 100
}

export function getStatusType(status: string | number): 'success' | 'primary' | 'warning' | 'danger' | 'info' {
  const map: Record<string, 'success' | 'primary' | 'warning' | 'danger' | 'info'> = {
    '0': 'info',
    '1': 'success',
    ACTIVE: 'success',
    PAID: 'success',
    APPROVED: 'success',
    COMPLETED: 'success',
    PENDING: 'warning',
    UPCOMING: 'warning',
    PROCESSING: 'primary',
    ONGOING: 'info',
    INACTIVE: 'info',
    FROZEN: 'info',
    DRAFT: 'info',
    EXPIRED: 'danger',
    CANCELLED: 'danger',
    REFUNDED: 'danger',
    REJECTED: 'danger',
    RESIGNED: 'danger',
  }
  return map[String(status)] || 'info'
}

export function getStatusText(status: string | number): string {
  const map: Record<string, string> = {
    '0': '已下架',
    '1': '已上架',
    ACTIVE: '正常',
    INACTIVE: '停用',
    FROZEN: '冻结',
    EXPIRED: '已过期',
    PENDING: '待处理',
    PROCESSING: '处理中',
    PAID: '已支付',
    REFUNDED: '已退款',
    CANCELLED: '已取消',
    UPCOMING: '待开始',
    ONGOING: '进行中',
    COMPLETED: '已完成',
    DRAFT: '草稿',
    APPROVED: '已通过',
    REJECTED: '已拒绝',
    RESIGNED: '已离职',
  }
  return map[String(status)] || String(status)
}

export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  return function (this: any, ...args: Parameters<T>) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
    }, delay)
  }
}

export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let lastTime = 0
  return function (this: any, ...args: Parameters<T>) {
    const now = Date.now()
    if (now - lastTime >= delay) {
      fn.apply(this, args)
      lastTime = now
    }
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}