import { Prisma } from '@prisma/client';

/**
 * canUseCard —— 全系统唯一的会员卡可用性判定入口（docs\05 §6.1）
 *
 * 按固定顺序逐条返回具体原因，调用方按 CARD_REASON_MESSAGES 给用户展示文案。
 */

export type CardReason =
  | 'OK'
  | 'FROZEN'
  | 'EXPIRED'
  | 'REFUNDED'
  | 'NEED_REASSIGN'
  | 'STORE_NOT_ALLOWED'
  | 'COURSE_TYPE_NOT_ALLOWED'
  | 'COACH_MISMATCH'
  | 'NO_QUANTITY'
  | 'NO_BALANCE';

export interface CanUseCardCard {
  /** legacy 状态：0 已用完 1 正常 2 已过期 3 已退款 */
  status: number;
  remainingTimes: number | null;
  remainingBalance?: Prisma.Decimal | number | string | null;
  expiredAt?: Date | string | null;
  frozenUntil?: Date | string | null;
  boundCoachId?: number | null;
}

export interface CanUseCardTemplate {
  /** TIMES 次卡 / DURATION 期限卡 / UNLIMITED 无限卡 / STORED_VALUE 储值卡 */
  type: string;
  /** 可用门店 id；空/未定义 = 全部门店 */
  storeIds?: number[] | null;
  /** 可用课程类型；空/未定义 = 全部课程 */
  courseTypes?: string[] | null;
}

export interface CanUseCardContext {
  at?: Date | string;
  storeId?: number | null;
  courseType?: string | null;
  coachId?: number | null;
  /** 储值卡本次要扣的金额 */
  price?: Prisma.Decimal | number | string | null;
}

export interface CanUseCardResult {
  ok: boolean;
  reason: CardReason;
  needRenew?: boolean;
}

/** 期限卡过期后的宽限天数（docs\01 §4 默认值） */
export const DEFAULT_GRACE_DAYS = 15;

export const CARD_REASON_MESSAGES: Record<CardReason, string> = {
  OK: '可用',
  FROZEN: '会员卡已冻结',
  EXPIRED: '会员卡已过期',
  REFUNDED: '会员卡已退卡',
  NEED_REASSIGN: '会员卡绑定教练已离职，需改派',
  STORE_NOT_ALLOWED: '该会员卡不适用于此门店',
  COURSE_TYPE_NOT_ALLOWED: '该会员卡不适用于此类课程',
  COACH_MISMATCH: '该会员卡只能约绑定的教练',
  NO_QUANTITY: '会员卡次数已用完',
  NO_BALANCE: '会员卡余额不足',
};

export function canUseCard(
  card: CanUseCardCard,
  template: CanUseCardTemplate,
  ctx: CanUseCardContext = {},
  graceDays: number = DEFAULT_GRACE_DAYS,
): CanUseCardResult {
  const at = ctx.at ? new Date(ctx.at) : new Date();

  // 1) 冻结
  if (card.frozenUntil && new Date(card.frozenUntil).getTime() > at.getTime()) {
    return { ok: false, reason: 'FROZEN' };
  }
  // 2) 已退款
  if (card.status === 3) {
    return { ok: false, reason: 'REFUNDED' };
  }
  // 3) 已过期（legacy status=2）
  if (card.status === 2) {
    return { ok: false, reason: 'EXPIRED' };
  }
  // 4) 已用完（legacy status=0，次卡）
  if (card.status === 0 && template.type === 'TIMES') {
    return { ok: false, reason: 'NO_QUANTITY' };
  }

  // 5) 有效期：过期后在宽限内仍可用（needRenew），宽限外拒绝
  let needRenew = false;
  if (card.expiredAt) {
    const expiredAtMs = new Date(card.expiredAt).getTime();
    if (at.getTime() > expiredAtMs + graceDays * 24 * 3600 * 1000) {
      return { ok: false, reason: 'EXPIRED' };
    }
    if (at.getTime() > expiredAtMs) {
      needRenew = true;
    }
  }

  // 6) 门店范围
  if (
    template.storeIds &&
    template.storeIds.length > 0 &&
    ctx.storeId != null &&
    !template.storeIds.includes(ctx.storeId)
  ) {
    return { ok: false, reason: 'STORE_NOT_ALLOWED' };
  }
  // 7) 课程类型
  if (
    template.courseTypes &&
    template.courseTypes.length > 0 &&
    ctx.courseType &&
    !template.courseTypes.includes(ctx.courseType)
  ) {
    return { ok: false, reason: 'COURSE_TYPE_NOT_ALLOWED' };
  }
  // 8) 绑定教练
  if (card.boundCoachId != null && ctx.coachId != null && card.boundCoachId !== ctx.coachId) {
    return { ok: false, reason: 'COACH_MISMATCH' };
  }
  // 9) 次卡次数
  if (template.type === 'TIMES' && (card.remainingTimes ?? 0) <= 0) {
    return { ok: false, reason: 'NO_QUANTITY' };
  }
  // 10) 储值卡余额
  if (template.type === 'STORED_VALUE' && ctx.price != null) {
    const balance = new Prisma.Decimal(card.remainingBalance ?? 0);
    if (balance.lt(new Prisma.Decimal(ctx.price))) {
      return { ok: false, reason: 'NO_BALANCE' };
    }
  }

  // 11) OK
  return needRenew ? { ok: true, reason: 'OK', needRenew: true } : { ok: true, reason: 'OK' };
}
