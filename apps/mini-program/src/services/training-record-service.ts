import { del, get, post, put } from '../utils/request'
import { API, getApiOrigin } from './api'
import type { PaginatedResponse } from '../types'
import { resolveImageUrl } from '@/utils/image'

export interface TrainingRecordImage {
  id: number
  uploaderRole: 'MEMBER' | 'COACH' | string
  uploadedBy: number
  imageUrl: string
  sortOrder: number
  createdAt: string
}

export interface TrainingRecordItem {
  id: number
  courseName: string
  trainedAt: string
  location: string
  memberNote: string
  coachNote: string
  imageCount: number
  coachName: string
  coachAvatar: string
  courseCoverImage: string
  source: string
  images: TrainingRecordImage[]
}

export interface TrainingRecordQuery {
  page?: number
  pageSize?: number
  keyword?: string
  userId?: number
  coachId?: number
  startDate?: string
  endDate?: string
}

function normalizeRecord(item: any): TrainingRecordItem {
  const apiOrigin = getApiOrigin()
  const coach = item?.coach || {}
  const course = item?.course || {}
  const images = Array.isArray(item?.images) ? item.images : []

  return {
    id: Number(item?.id || 0),
    courseName: String(item?.courseName || course?.name || '训练课程'),
    trainedAt: String(item?.trainedAt || ''),
    location: String(item?.location || '场地待定'),
    memberNote: String(item?.memberNote || ''),
    coachNote: String(item?.coachNote || ''),
    imageCount: Number(item?.imageCount || images.length || 0),
    coachName: String(coach?.name || ''),
    coachAvatar: resolveImageUrl(coach?.avatar || '', apiOrigin, ''),
    courseCoverImage: resolveImageUrl(course?.coverImage || '', apiOrigin, ''),
    source: String(item?.source || 'BOOKING'),
    images: images.map((image: any) => ({
      id: Number(image?.id || 0),
      uploaderRole: String(image?.uploaderRole || ''),
      uploadedBy: Number(image?.uploadedBy || 0),
      imageUrl: resolveImageUrl(image?.imageUrl || '', apiOrigin, ''),
      sortOrder: Number(image?.sortOrder || 0),
      createdAt: String(image?.createdAt || ''),
    })),
  }
}

function normalizeRecordList(payload: any, params: TrainingRecordQuery = {}): PaginatedResponse<TrainingRecordItem> {
  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.list)
      ? payload.list
      : Array.isArray(payload)
        ? payload
        : []

  return {
    items: rawItems.map(normalizeRecord),
    total: Number(payload?.total || rawItems.length || 0),
    page: Number(payload?.page || params.page || 1),
    pageSize: Number(payload?.pageSize || params.pageSize || rawItems.length || 10),
    totalPages: Number(payload?.totalPages || 1),
  }
}

export async function getMyTrainingRecords(params: TrainingRecordQuery = {}): Promise<PaginatedResponse<TrainingRecordItem>> {
  const payload = await get<any>(API.TRAINING_RECORD.MY_LIST, params, { showLoading: false })
  return normalizeRecordList(payload, params)
}

export async function getMyTrainingRecordDetail(id: number): Promise<TrainingRecordItem> {
  const payload = await get<any>(API.TRAINING_RECORD.MY_DETAIL(id), undefined, { showLoading: false })
  return normalizeRecord(payload || {})
}

export async function createMyTrainingRecord(data: {
  courseName: string
  trainedAt: string
  location?: string
  memberNote?: string
}): Promise<TrainingRecordItem> {
  const payload = await post<any>(API.TRAINING_RECORD.MY_CREATE, data)
  return normalizeRecord(payload || {})
}

export async function updateMyTrainingRecordNote(id: number, memberNote: string): Promise<TrainingRecordItem> {
  const payload = await put<any>(API.TRAINING_RECORD.MY_NOTE(id), { memberNote })
  return normalizeRecord(payload || {})
}

export async function addMyTrainingRecordImage(id: number, imageUrl: string, sortOrder = 0): Promise<TrainingRecordItem> {
  const payload = await post<any>(API.TRAINING_RECORD.MY_IMAGES(id), { imageUrl, sortOrder })
  return normalizeRecord(payload || {})
}

export async function deleteMyTrainingRecordImage(id: number, imageId: number): Promise<void> {
  await del(API.TRAINING_RECORD.MY_IMAGE(id, imageId))
}

export async function getCoachTrainingRecords(params: TrainingRecordQuery = {}): Promise<PaginatedResponse<TrainingRecordItem>> {
  const payload = await get<any>(API.TRAINING_RECORD.COACH_LIST, params, { showLoading: false })
  return normalizeRecordList(payload, params)
}

export async function getCoachTrainingRecordDetail(id: number): Promise<TrainingRecordItem> {
  const payload = await get<any>(API.TRAINING_RECORD.COACH_DETAIL(id), undefined, { showLoading: false })
  return normalizeRecord(payload || {})
}

export async function updateCoachTrainingRecordNote(id: number, coachNote: string): Promise<TrainingRecordItem> {
  const payload = await put<any>(API.TRAINING_RECORD.COACH_NOTE(id), { coachNote })
  return normalizeRecord(payload || {})
}

export async function addCoachTrainingRecordImage(id: number, imageUrl: string, sortOrder = 0): Promise<TrainingRecordItem> {
  const payload = await post<any>(API.TRAINING_RECORD.COACH_IMAGES(id), { imageUrl, sortOrder })
  return normalizeRecord(payload || {})
}

export async function deleteCoachTrainingRecordImage(id: number, imageId: number): Promise<void> {
  await del(API.TRAINING_RECORD.COACH_IMAGE(id, imageId))
}

export default {
  getMyTrainingRecords,
  getMyTrainingRecordDetail,
  createMyTrainingRecord,
  updateMyTrainingRecordNote,
  addMyTrainingRecordImage,
  deleteMyTrainingRecordImage,
  getCoachTrainingRecords,
  getCoachTrainingRecordDetail,
  updateCoachTrainingRecordNote,
  addCoachTrainingRecordImage,
  deleteCoachTrainingRecordImage,
}
