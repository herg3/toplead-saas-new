import { Prisma } from '@prisma/client';

/**
 * 退卡可退金额计算（docs\01 F-CARD-10）
 * - 次卡：实付单价 × 剩余次数（实付单价优先用 paidUnitPrice，缺省用 saleAmount / template.times）
 * - 储值卡：剩余余额
 * - 期限卡：按剩余天数折算（有 template.days 且 expiredAt 时）；无限卡/无到期日 → 0
 * 金额一律 Decimal，ROUND_HALF_UP。
 */
export interface RefundableCardInput {
  paidUnitPrice?: Prisma.Decimal | number | string | null;
  saleAmount?: Prisma.Decimal | number | string | null;
  remainingTimes: number | null;
  remainingBalance?: Prisma.Decimal | number | string | null;
  expiredAt?: Date | string | null;
  template: {
    type: string;
    times?: number | null;
    days?: number | null;
  };
}

export function calcCardRefund(card: RefundableCardInput, now: Date = new Date()): Prisma.Decimal {
  const saleAmount = new Prisma.Decimal(card.saleAmount ?? 0);
  const type = card.template?.type;

  if (type === 'TIMES') {
    const unit =
      card.paidUnitPrice != null
        ? new Prisma.Decimal(card.paidUnitPrice)
        : card.template?.times
          ? saleAmount.div(card.template.times)
          : new Prisma.Decimal(0);
    const qty = card.remainingTimes ?? 0;
    return unit.mul(qty).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }

  if (type === 'STORED_VALUE') {
    return new Prisma.Decimal(card.remainingBalance ?? 0).toDecimalPlaces(
      2,
      Prisma.Decimal.ROUND_HALF_UP,
    );
  }

  if (type === 'DURATION') {
    const totalDays = card.template?.days ?? 0;
    if (!totalDays || !card.expiredAt) {
      return new Prisma.Decimal(0);
    }
    const msLeft = new Date(card.expiredAt).getTime() - now.getTime();
    const remainDays = Math.min(totalDays, Math.max(0, Math.ceil(msLeft / 86400000)));
    return saleAmount
      .mul(remainDays)
      .div(totalDays)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }

  // UNLIMITED 或未知类型
  return new Prisma.Decimal(0);
}
