import { API } from './api'
import { get } from '@/utils/request'

export interface CouponItem {
  id: number
  type: string
  value: number
  minOrderAmount: number
  description: string
  expiredAt: string
  status: number
  rule?: {
    name: string
  } | null
}

export async function getMyCoupons(): Promise<CouponItem[]> {
  return get(API.COUPON.MY, undefined, { showLoading: false, showError: false })
}
