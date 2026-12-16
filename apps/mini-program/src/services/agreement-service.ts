import { get } from '../utils/request'
import { API } from './api'

export type AgreementType = 'USER' | 'PRIVACY' | 'MERCHANT'

export interface AgreementDetail {
  id?: number | null
  type: AgreementType
  title: string
  content: string
  version?: string
  status: number
  updatedAt?: string | null
  isDefault?: boolean
}

export async function getAgreementDetail(type: AgreementType): Promise<AgreementDetail> {
  const payload = await get<any>(API.AGREEMENT.PUBLIC_DETAIL(type), undefined, {
    showLoading: false,
    showError: false,
  })
  return {
    id: payload?.id ?? null,
    type,
    title: String(payload?.title || getDefaultTitle(type)),
    content: String(payload?.content || ''),
    version: String(payload?.version || ''),
    status: Number(payload?.status ?? 1),
    updatedAt: payload?.updatedAt || null,
    isDefault: Boolean(payload?.isDefault),
  }
}

function getDefaultTitle(type: AgreementType) {
  if (type === 'PRIVACY') return '隐私政策'
  if (type === 'MERCHANT') return '商家协议'
  return '用户协议'
}

export default {
  getAgreementDetail,
}
