/**
 * 文件路径: src/types/index.ts
 * 功能: 全局类型定义
 */

/**
 * API 统一响应格式
 */
export interface Response<T = any> {
  code: number;
  data: T;
  message: string;
}

/**
 * 分页参数
 */
export interface PaginationParams {
  page: number;
  pageSize: number;
}

/**
 * 分页响应
 */
export interface PaginatedResponse<T = any> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * 用户信息
 */
export interface User {
  id: number;
  phone: string;
  nickname: string;
  avatar: string;
  avatarRaw?: string;
  role: 'USER' | 'COACH' | 'OWNER' | 'PLATFORM';
  tenantId: number;
  tenantName: string;
}

/**
 * 主题配置
 */
export interface Theme {
  tenantId: number;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string;
  bannerUrl: string;
  storeNameDisplay: string;
  storeName?: string;
  coachLabel?: string;
  backgroundColor?: string;
  listImage?: string;
  isDark?: boolean;
  mallEnabled?: boolean;
  scheduleExportEnabled?: boolean;
  trainingPlanEnabled?: boolean;
  activityEnabled?: boolean;
  courseGroupEnabled?: boolean;
  auditStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

/**
 * 课程类型
 */
export type CourseType = 'GROUP' | 'PRIVATE';

/**
 * 课程状态
 */
export type CourseStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

/**
 * 课程信息
 */
export interface Course {
  id: number;
  courseId?: number;
  tenantId: number;
  name: string;
  type: CourseType;
  coachId: number;
  coachName?: string;
  coachAvatar?: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  status: CourseStatus;
  duration?: number;
  difficulty?: number;
  description?: string;
  coverImage?: string;
  price?: number;
  location?: string;
  waitlistCount?: number;
  coachIntroduction?: string;
  coachSpecialty?: string | string[];
}

export interface CourseGroupRule {
  id: number;
  tenantId: number;
  courseId: number;
  groupPriceCents: number;
  groupPrice: number;
  requiredParticipants: number;
  validMinutes: number;
  maxGroups?: number | null;
  soldGroups?: number;
  successGroupCount?: number;
  remainingGroups?: number | null;
  soldOut?: boolean;
  status: 'ACTIVE' | 'DISABLED';
}

export interface CourseGroupParticipant {
  id: number;
  userId: number;
  role: 'LEADER' | 'MEMBER';
  status: 'PAID' | 'REFUNDED' | 'CANCELLED';
  paidAmountCents: number;
  paidAt?: string | null;
  refundedAt?: string | null;
  refundReason?: string | null;
  joinedAt?: string;
  user?: {
    id: number;
    nickname?: string | null;
    avatar?: string | null;
  } | null;
}

export interface CourseGroupSession {
  id: number;
  tenantId: number;
  courseId: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED';
  requiredParticipants: number;
  groupPriceCents: number;
  groupPrice: number;
  courseName: string;
  courseCover?: string;
  expiresAt: string;
  succeededAt?: string | null;
  failedAt?: string | null;
  cancelledAt?: string | null;
  paidCount: number;
  remainingCount: number;
  currentUserJoined: boolean;
  participants: CourseGroupParticipant[];
}

export interface CourseEntitlement {
  id: number;
  tenantId: number;
  userId: number;
  courseId: number;
  sourceType: string;
  sourceOrderId: number;
  remainingUses: number;
  status: 'ACTIVE' | 'USED' | 'EXPIRED' | 'REVOKED';
  createdAt: string;
  updatedAt: string;
  course?: {
    id: number;
    name: string;
    price?: number;
    coverImage?: string;
    status?: number;
  } | null;
  groupSession?: {
    id: number;
    status: string;
    succeededAt?: string | null;
    courseName?: string;
  } | null;
}

/**
 * 预约状态
 */
export type BookingStatus = 'BOOKED' | 'CONFIRMED' | 'WAITLIST' | 'CHECKED_IN' | 'CANCELLED' | 'NO_SHOW';

/**
 * 预约信息
 */
export interface Booking {
  id: number;
  tenantId: number;
  courseId: number;
  userId: number;
  status: BookingStatus;
  verifyCode: string;
  checkedAt?: string;
  createdAt: string;
  course?: Course;
}

/**
 * 会员卡类型
 */
export type CardType = 'TIMES' | 'PERIOD';

/**
 * 会员卡状态
 */
export type CardStatus = 'ACTIVE' | 'EXPIRED' | 'USED_UP';

/**
 * 会员卡信息
 */
export interface MemberCard {
  id: number;
  tenantId: number;
  userId: number;
  cardType: CardType;
  timesTotal?: number;
  timesRemaining?: number;
  startDate?: string;
  endDate?: string;
  status: CardStatus;
  createdAt: string;
}

/**
 * 课程列表查询参数
 */
export interface CourseListParams extends PaginationParams {
  type?: CourseType;
  coachId?: number;
  startDate?: string;
  endDate?: string;
  forExport?: boolean;
}

/**
 * 预约列表查询参数
 */
export interface BookingListParams extends PaginationParams {
  status?: BookingStatus;
}


