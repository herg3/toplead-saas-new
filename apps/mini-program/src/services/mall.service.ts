import { API } from './api'
import { del, get, post, put } from '@/utils/request'
import { getApiOrigin } from './api'

export interface MallPublicConfig {
  tenantId: number
  tenantName: string
  mallEnabled: boolean
  settings: {
    supportExpress: boolean
    orderNotice: string
    afterSalePolicy: string
    autoConfirmDays: number
  }
  theme: {
    storeName: string
    logoUrl: string
    bannerUrl: string
    listImage: string
    primaryColor: string
    secondaryColor: string
    backgroundColor: string
    isDark: boolean
  }
}

export interface MallCategory {
  id: number
  name: string
  sortOrder: number
  status: number
}

export interface MallProductSku {
  id: number
  skuCode: string
  name: string
  spec: string[]
  price: number
  marketPrice: number | null
  stock: number
  sales: number
  status: number
  weight: number | null
}

export interface MallProduct {
  id: number
  categoryId: number | null
  name: string
  subtitle: string
  cover: string
  images: string[]
  detail: string
  type: 'PHYSICAL' | 'VIRTUAL'
  status: number
  sortOrder: number
  price: number
  marketPrice: number | null
  stock: number
  sales: number
  weight: number | null
  category?: MallCategory | null
  skuId?: number | null
  skus?: MallProductSku[]
  createdAt: string
  updatedAt: string
}

export interface MallProductReview {
  id: number
  productId: number
  orderId: number
  orderItemId: number
  userId: number
  rating: number
  content: string
  status: number
  reply: string
  rejectReason?: string
  repliedAt?: string
  createdAt: string
  updatedAt: string
  user?: {
    id: number
    nickname: string
    avatar: string
  }
}

export interface MallCartItem {
  id: number
  quantity: number
  selected: boolean
  subtotal: number
  product: MallProduct & {
    sku: MallProductSku | null
  }
}

export interface MallAddress {
  id: number
  receiverName: string
  phone: string
  province: string
  city: string
  district: string
  detail: string
  postalCode: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
  fullAddress: string
}

export interface MallOrderPreview {
  items: Array<{
    cartItemId: number
    productId: number
    skuId: number
    productName: string
    skuName: string
    cover: string
    price: number
    quantity: number
    totalAmount: number
  }>
  totalAmount: number
  freightAmount: number
  discountAmount: number
  couponDiscountAmount: number
  pointDiscountAmount: number
  pointsUsed: number
  availablePoints: number
  payAmount: number
  coupon: {
    id: number
    code: string
    type: string
    value: number
    minOrderAmount: number
    description: string
  } | null
  address: MallAddress | null
}

export interface MallOrder {
  id: number
  orderNo: string
  status: string
  totalAmount: number
  freightAmount: number
  discountAmount: number
  payAmount: number
  paymentMethod: string
  paymentNo: string
  couponId: number | null
  couponCode: string
  couponDiscountAmount: number
  pointsUsed: number
  pointDiscountAmount: number
  pointReward: number
  remark: string
  paidAt?: string
  closedAt?: string
  completedAt?: string
  createdAt: string
  updatedAt: string
  address: MallAddress | null
  shipment?: {
    id: number
    company: string
    trackingNo: string
    remark: string
    shippedAt: string
    createdAt: string
    updatedAt: string
  } | null
  items: Array<{
    id: number
    productId: number
    skuId: number
    productName: string
    skuName: string
    cover: string
    price: number
    quantity: number
    totalAmount: number
    createdAt: string
    review?: MallProductReview | null
  }>
}

function normalizeAssetUrl(url?: string | null): string {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  const apiOrigin = getApiOrigin()
  return `${apiOrigin}${url.startsWith('/') ? url : `/${url}`}`
}

function normalizeMallConfig(payload: MallPublicConfig): MallPublicConfig {
  return {
    ...payload,
    theme: {
      ...payload.theme,
      logoUrl: normalizeAssetUrl(payload.theme.logoUrl),
      bannerUrl: normalizeAssetUrl(payload.theme.bannerUrl),
      listImage: normalizeAssetUrl(payload.theme.listImage),
    },
  }
}

function normalizeMallProduct<T extends MallProduct>(product: T): T {
  return {
    ...product,
    cover: normalizeAssetUrl(product.cover),
    images: Array.isArray(product.images) ? product.images.map((item) => normalizeAssetUrl(item)) : [],
  }
}

function normalizeMallOrder<T extends MallOrder>(order: T): T {
  return {
    ...order,
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({
          ...item,
          cover: normalizeAssetUrl(item.cover),
          review: item.review ? normalizeMallReview(item.review) : item.review,
        }))
      : [],
  }
}

function normalizeMallReview<T extends MallProductReview>(review: T): T {
  return {
    ...review,
    user: review.user
      ? {
          ...review.user,
          avatar: normalizeAssetUrl(review.user.avatar),
        }
      : review.user,
  }
}

function normalizePublicMallReview<T extends MallProductReview>(review: T): T {
  const normalized = normalizeMallReview(review)
  return {
    ...normalized,
    user: normalized.user
      ? {
          ...normalized.user,
          id: 0,
          nickname: normalized.user.nickname || '匿名用户',
          avatar: '',
        }
      : normalized.user,
  }
}

export async function getMallPublicConfig(tenantId: number): Promise<MallPublicConfig> {
  const payload = await get<MallPublicConfig>(API.MALL.PUBLIC_CONFIG, { tenantId }, { showLoading: false, showError: false })
  return normalizeMallConfig(payload)
}

export async function getMallCategories(tenantId: number): Promise<MallCategory[]> {
  return get<MallCategory[]>(API.MALL.PUBLIC_CATEGORIES, { tenantId }, { showLoading: false, showError: false })
}

export async function getMallProducts(
  tenantId: number,
  params?: { categoryId?: number; keyword?: string },
): Promise<MallProduct[]> {
  const payload = await get<MallProduct[]>(API.MALL.PUBLIC_PRODUCTS, { tenantId, ...params }, { showLoading: false, showError: false })
  return payload.map((item) => normalizeMallProduct(item))
}

export async function getMallProductDetail(tenantId: number, id: number): Promise<MallProduct> {
  const payload = await get<MallProduct>(API.MALL.PUBLIC_PRODUCT_DETAIL(id), { tenantId }, { showLoading: false, showError: false })
  return normalizeMallProduct(payload)
}

export async function getMallProductReviews(tenantId: number, id: number): Promise<{
  list: MallProductReview[]
  summary: {
    count: number
    averageRating: number
  }
}> {
  const payload = await get<{
    list: MallProductReview[]
    summary: {
      count: number
      averageRating: number
    }
  }>(API.MALL.PUBLIC_PRODUCT_REVIEWS(id), { tenantId }, { showLoading: false, showError: false })

  return {
    ...payload,
    list: Array.isArray(payload.list) ? payload.list.map((item) => normalizePublicMallReview(item)) : [],
  }
}

export async function getMallCart(): Promise<{
  list: MallCartItem[]
  summary: {
    totalCount: number
    selectedCount: number
    selectedAmount: number
  }
}> {
  const payload = await get<{
    list: MallCartItem[]
    summary: {
      totalCount: number
      selectedCount: number
      selectedAmount: number
    }
  }>(API.MALL.CART, undefined, { showLoading: false, showError: false })
  return {
    ...payload,
    list: payload.list.map((item) => ({
      ...item,
      product: {
        ...normalizeMallProduct(item.product),
        sku: item.product.sku,
      },
    })),
  }
}

export async function addMallCartItem(data: {
  productId: number
  skuId: number
  quantity: number
  selected?: boolean
}) {
  return post(API.MALL.CART, data, { showLoading: false, showError: false })
}

export async function updateMallCartItem(id: number, data: {
  quantity?: number
  selected?: boolean
}) {
  const payload = await put<{
    list: MallCartItem[]
    summary: {
      totalCount: number
      selectedCount: number
      selectedAmount: number
    }
  }>(API.MALL.CART_ITEM(id), data, { showLoading: false, showError: false })
  return {
    ...payload,
    list: payload.list.map((item) => ({
      ...item,
      product: {
        ...normalizeMallProduct(item.product),
        sku: item.product.sku,
      },
    })),
  }
}

export async function removeMallCartItem(id: number) {
  return del(API.MALL.CART_ITEM(id), { showLoading: false, showError: false })
}

export async function getMallAddresses(): Promise<MallAddress[]> {
  return get(API.MALL.ADDRESSES, undefined, { showLoading: false, showError: false })
}

export async function createMallAddress(data: {
  receiverName: string
  phone: string
  province: string
  city: string
  district: string
  detail: string
  postalCode?: string
  isDefault?: boolean
}): Promise<MallAddress> {
  return post(API.MALL.ADDRESSES, data, { showLoading: false, showError: false })
}

export async function updateMallAddress(id: number, data: {
  receiverName?: string
  phone?: string
  province?: string
  city?: string
  district?: string
  detail?: string
  postalCode?: string
  isDefault?: boolean
}): Promise<MallAddress> {
  return put(API.MALL.ADDRESS_ITEM(id), data, { showLoading: false, showError: false })
}

export async function deleteMallAddress(id: number) {
  return del(API.MALL.ADDRESS_ITEM(id), { showLoading: false, showError: false })
}

export async function previewMallOrder(data: {
  cartItemIds?: number[]
  productId?: number
  skuId?: number
  quantity?: number
  addressId?: number
  couponId?: number
  usePoints?: number
}): Promise<MallOrderPreview> {
  const payload = await post<MallOrderPreview>(API.MALL.ORDER_PREVIEW, data, { showLoading: false, showError: false })
  return {
    ...payload,
    items: payload.items.map((item) => ({
      ...item,
      cover: normalizeAssetUrl(item.cover),
    })),
  }
}

export async function createMallOrder(data: {
  cartItemIds?: number[]
  productId?: number
  skuId?: number
  quantity?: number
  addressId?: number
  couponId?: number
  usePoints?: number
  remark?: string
}): Promise<MallOrder> {
  const payload = await post<MallOrder>(API.MALL.ORDERS, data, { showLoading: false, showError: false })
  return normalizeMallOrder(payload)
}

export async function mockPayMallOrder(id: number): Promise<MallOrder> {
  const payload = await post<MallOrder>(API.MALL.ORDER_MOCK_PAY(id), undefined, { showLoading: false, showError: false })
  return normalizeMallOrder(payload)
}

export async function getMyMallOrders(): Promise<MallOrder[]> {
  const payload = await get<MallOrder[]>(API.MALL.MY_ORDERS, undefined, { showLoading: false, showError: false })
  return payload.map((item) => normalizeMallOrder(item))
}

export async function getMallOrderDetail(id: number): Promise<MallOrder> {
  const payload = await get<MallOrder>(API.MALL.MY_ORDER_DETAIL(id), undefined, { showLoading: false, showError: false })
  return normalizeMallOrder(payload)
}

export async function confirmReceiptMallOrder(id: number): Promise<MallOrder> {
  const payload = await post<MallOrder>(API.MALL.ORDER_CONFIRM_RECEIPT(id), undefined, { showLoading: false, showError: false })
  return normalizeMallOrder(payload)
}

export async function createMallOrderReview(orderId: number, data: {
  orderItemId: number
  rating: number
  content: string
}): Promise<MallProductReview> {
  const payload = await post<MallProductReview>(API.MALL.ORDER_REVIEW(orderId), data, { showLoading: false, showError: false })
  return normalizeMallReview(payload)
}

