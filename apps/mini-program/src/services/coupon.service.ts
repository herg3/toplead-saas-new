import { API } from './api'
import { get, post } from '@/utils/request'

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

export interface PointRecordItem {
  id: number
  points: number
  balance: number
  type: string
  description: string
  relatedId?: number
  createdAt: string
}

export interface PointRecordResult {
  total: number
  page: number
  pageSize: number
  list: PointRecordItem[]
  balance: number
  checkIn?: PointCheckInSummary
}

export interface PointCheckInSummary {
  checkedInToday: boolean
  streakDays: number
  today: number
  totalCheckInDays: number
}

export interface CheckInResult {
  success: boolean
  checkedIn: boolean
  reason?: string
  balance: number
  record?: PointRecordItem
  checkIn?: PointCheckInSummary
}

export interface PointTaskItem {
  eventType: string
  type: string
  title: string
  description: string
  points: number
  actionText: string
  route?: string
  status: 'available' | 'completed' | 'pending_workflow'
  completedToday: number
  completedTotal: number
}

export interface PointTasksResult {
  balance: number
  checkIn: PointCheckInSummary
  tasks: PointTaskItem[]
}

export interface CouponRedeemRule {
  id: number
  name: string
  description?: string
  triggerValue: number
  couponType: string
  couponValue: number
  minOrderAmount?: number
  validDays: number
}

export type PointRedeemType = 'COURSE' | 'MEMBER_CARD' | 'ACTIVITY' | 'PHYSICAL'

export interface PointRedeemItem {
  id: number
  type: PointRedeemType
  name: string
  description: string
  coverImage?: string
  pointsCost: number
  targetId: number
  skuId?: number | null
  quantity: number
  stockLimit?: number | null
  redeemedCount: number
  remainingStock?: number | null
  perUserLimit: number
  status: number
  canRedeem?: boolean
}

export interface PointRedeemItemsResult {
  balance: number
  list: PointRedeemItem[]
}

export interface PointRedeemOrder {
  id: number
  type: PointRedeemType
  pointsCost: number
  quantity: number
  status: string
  fulfillmentType?: string
  fulfillmentId?: number | null
  item?: PointRedeemItem
  createdAt: string
}

export async function getMyCoupons(): Promise<CouponItem[]> {
  return get(API.COUPON.MY, undefined, { showLoading: false, showError: false })
}

export async function getMyPointRecords(params?: { page?: number; pageSize?: number }): Promise<PointRecordResult> {
  return get(API.COUPON.MY_POINTS, params, { showLoading: false, showError: false })
}

export async function checkInForPoints(): Promise<CheckInResult> {
  return post(API.COUPON.CHECK_IN, undefined, { showLoading: false, showError: false })
}

export async function getMyPointTasks(): Promise<PointTasksResult> {
  return get(API.COUPON.MY_TASKS, undefined, { showLoading: false, showError: false })
}

export async function getCouponRedeemRules(): Promise<CouponRedeemRule[]> {
  return get(API.COUPON.REDEEM_RULES, undefined, { showLoading: false, showError: false })
}

export async function redeemCouponRule(id: number): Promise<CouponItem> {
  return post(API.COUPON.REDEEM(id), undefined, { showLoading: false, showError: false })
}

export async function getPointRedeemItems(params?: { type?: PointRedeemType }): Promise<PointRedeemItemsResult> {
  return get(API.COUPON.POINT_REDEEM_ITEMS, params, { showLoading: false, showError: false })
}

export async function getPointRedeemOrders(): Promise<PointRedeemOrder[]> {
  return get(API.COUPON.POINT_REDEEM_ORDERS, undefined, { showLoading: false, showError: false })
}

export async function redeemPointItem(id: number, data?: { addressId?: number; remark?: string }): Promise<PointRedeemOrder> {
  return post(API.COUPON.POINT_REDEEM(id), data || {}, { showLoading: false, showError: false })
}

