import { del, get, post, put } from '../utils/request'
import { API, getApiOrigin } from './api'
import type { PaginatedResponse } from '../types'
import { resolveImageUrl } from '@/utils/image'

export interface TrainingPlanItem {
  id: number
  coachId: number
  courseId: number
  title: string
  goal: string
  content: string
  coachNote: string
  status: string
  updatedAt: string
  createdAt: string
  coachName: string
  coachAvatar: string
  courseName: string
  courseCoverImage: string
}

export interface TrainingPlanQuery {
  page?: number
  pageSize?: number
  keyword?: string
  courseId?: number
  status?: 'ACTIVE' | 'ARCHIVED'
}

export interface TrainingPlanPayload {
  courseId: number
  title: string
  goal?: string
  content: string
  coachNote?: string
}

export interface TrainingPlanTemplateItem {
  id: number
  coachId: number
  courseId: number
  title: string
  goal: string
  content: string
  coachNote: string
  status: string
  usageCount: number
  updatedAt: string
  createdAt: string
  courseName: string
}

export interface TrainingPlanTemplateQuery extends TrainingPlanQuery {}

export interface TrainingPlanTemplatePayload {
  courseId?: number
  title: string
  goal?: string
  content: string
  coachNote?: string
}

function normalizePlan(item: any): TrainingPlanItem {
  const apiOrigin = getApiOrigin()
  const course = item?.course || {}
  const coach = item?.coach || {}

  return {
    id: Number(item?.id || 0),
    coachId: Number(item?.coachId || 0),
    courseId: Number(item?.courseId || 0),
    title: String(item?.title || '训练计划'),
    goal: String(item?.goal || ''),
    content: String(item?.content || ''),
    coachNote: String(item?.coachNote || ''),
    status: String(item?.status || 'ACTIVE'),
    updatedAt: String(item?.updatedAt || ''),
    createdAt: String(item?.createdAt || ''),
    coachName: String(coach?.name || '教练'),
    coachAvatar: resolveImageUrl(coach?.avatar || '', apiOrigin, ''),
    courseName: String(course?.name || '未命名课程'),
    courseCoverImage: resolveImageUrl(course?.coverImage || '', apiOrigin, ''),
  }
}

function normalizePlanList(payload: any, params: TrainingPlanQuery = {}): PaginatedResponse<TrainingPlanItem> {
  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload)
        ? payload
        : []

  return {
    items: rawItems.map(normalizePlan),
    total: Number(payload?.total || rawItems.length || 0),
    page: Number(payload?.page || params.page || 1),
    pageSize: Number(payload?.pageSize || params.pageSize || rawItems.length || 20),
    totalPages: Number(payload?.totalPages || 1),
  }
}

function normalizeTemplate(item: any): TrainingPlanTemplateItem {
  const course = item?.course || {}

  return {
    id: Number(item?.id || 0),
    coachId: Number(item?.coachId || 0),
    courseId: Number(item?.courseId || 0),
    title: String(item?.title || '训练计划模板'),
    goal: String(item?.goal || ''),
    content: String(item?.content || ''),
    coachNote: String(item?.coachNote || ''),
    status: String(item?.status || 'ACTIVE'),
    usageCount: Number(item?.usageCount || 0),
    updatedAt: String(item?.updatedAt || ''),
    createdAt: String(item?.createdAt || ''),
    courseName: String(course?.name || (item?.courseId ? '课程模板' : '通用模板')),
  }
}

function normalizeTemplateList(payload: any, params: TrainingPlanTemplateQuery = {}): PaginatedResponse<TrainingPlanTemplateItem> {
  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload)
        ? payload
        : []

  return {
    items: rawItems.map(normalizeTemplate),
    total: Number(payload?.total || rawItems.length || 0),
    page: Number(payload?.page || params.page || 1),
    pageSize: Number(payload?.pageSize || params.pageSize || rawItems.length || 20),
    totalPages: Number(payload?.totalPages || 1),
  }
}

export async function getMyTrainingPlans(params: TrainingPlanQuery = {}): Promise<PaginatedResponse<TrainingPlanItem>> {
  const payload = await get<any>(API.TRAINING_PLAN.MY_LIST, params, { showLoading: false })
  return normalizePlanList(payload, params)
}

export async function getMyTrainingPlanDetail(id: number): Promise<TrainingPlanItem> {
  const payload = await get<any>(API.TRAINING_PLAN.MY_DETAIL(id), undefined, { showLoading: false })
  return normalizePlan(payload || {})
}

export async function getCoachTrainingPlans(params: TrainingPlanQuery = {}): Promise<PaginatedResponse<TrainingPlanItem>> {
  const payload = await get<any>(API.TRAINING_PLAN.COACH_LIST, params, { showLoading: false })
  return normalizePlanList(payload, params)
}

export async function getCoachTrainingPlanDetail(id: number): Promise<TrainingPlanItem> {
  const payload = await get<any>(API.TRAINING_PLAN.COACH_DETAIL(id), undefined, { showLoading: false })
  return normalizePlan(payload || {})
}

export async function createCoachTrainingPlan(data: TrainingPlanPayload): Promise<TrainingPlanItem> {
  const payload = await post<any>(API.TRAINING_PLAN.COACH_CREATE, data)
  return normalizePlan(payload || {})
}

export async function updateCoachTrainingPlan(id: number, data: Partial<TrainingPlanPayload> & { status?: 'ACTIVE' | 'ARCHIVED' }): Promise<TrainingPlanItem> {
  const payload = await put<any>(API.TRAINING_PLAN.COACH_UPDATE(id), data)
  return normalizePlan(payload || {})
}

export async function getCoachTrainingPlanTemplates(params: TrainingPlanTemplateQuery = {}): Promise<PaginatedResponse<TrainingPlanTemplateItem>> {
  const payload = await get<any>(API.TRAINING_PLAN.COACH_TEMPLATE_LIST, params, { showLoading: false })
  return normalizeTemplateList(payload, params)
}

export async function createCoachTrainingPlanTemplate(data: TrainingPlanTemplatePayload): Promise<TrainingPlanTemplateItem> {
  const payload = await post<any>(API.TRAINING_PLAN.COACH_TEMPLATE_CREATE, data)
  return normalizeTemplate(payload || {})
}

export async function useCoachTrainingPlanTemplate(id: number): Promise<TrainingPlanTemplateItem> {
  const payload = await post<any>(API.TRAINING_PLAN.COACH_TEMPLATE_USE(id), undefined, { showLoading: false })
  return normalizeTemplate(payload || {})
}

export async function deleteCoachTrainingPlanTemplate(id: number): Promise<TrainingPlanTemplateItem> {
  const payload = await del<any>(API.TRAINING_PLAN.COACH_TEMPLATE_DELETE(id), { showLoading: false })
  return normalizeTemplate(payload || {})
}

export default {
  getMyTrainingPlans,
  getMyTrainingPlanDetail,
  getCoachTrainingPlans,
  getCoachTrainingPlanDetail,
  createCoachTrainingPlan,
  updateCoachTrainingPlan,
  getCoachTrainingPlanTemplates,
  createCoachTrainingPlanTemplate,
  useCoachTrainingPlanTemplate,
  deleteCoachTrainingPlanTemplate,
}
