import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { LedgerType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { calcCardRefund } from './card-refund';
import { runWithTenantContext } from '../../common/context/tenant.context';

export interface ApplyEntitlementInput {
  tenantId: number;
  memberCardId: number;
  memberId: number;
  type: LedgerType;
  /** 次数变动（可负；不传 = 0） */
  deltaQty?: number;
  /** 余额变动（可负；不传 = 0） */
  deltaBalance?: Prisma.Decimal | number | string;
  refType?: string;
  refId?: number;
  /** 幂等键：同键重复调用返回首次流水，不再改卡 */
  idempotencyKey?: string;
  operatorType?: 'MEMBER' | 'STAFF' | 'SYSTEM';
  operatorId?: number;
  remark?: string;
}

/**
 * 权益流水服务（手术 C：权益只增不改）
 *
 * 唯一允许改动 member_cards 次数/余额的入口：
 * 事务内 → 幂等键查重 → 写 entitlement_ledger → 同事务更新缓存列（remainingTimes / remainingBalance）。
 */
@Injectable()
export class EntitlementService {
  constructor(private readonly prisma: PrismaService) {}

  /** 独立事务版本 */
  async apply(input: ApplyEntitlementInput) {
    return this.prisma.$transaction((tx) => this.applyInTransaction(tx, input));
  }

  /** 已有事务内版本（供 booking 等调用方把自己的事务 tx 传进来，保证原子性） */
  async applyInTransaction(tx: Prisma.TransactionClient, input: ApplyEntitlementInput) {
    if (input.idempotencyKey) {
      const existing = await tx.entitlementLedger.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        return existing;
      }
    }

    const card = await tx.memberCard.findFirst({
      where: { id: input.memberCardId, tenantId: input.tenantId },
    });

    if (!card) {
      throw new NotFoundException('会员卡不存在');
    }

    const deltaQty = input.deltaQty ?? 0;
    const deltaBalance = new Prisma.Decimal(input.deltaBalance ?? 0);

    const nextQty = card.remainingTimes === null ? null : card.remainingTimes + deltaQty;
    if (nextQty !== null && nextQty < 0) {
      throw new BadRequestException('会员卡剩余次数不足');
    }

    const hasBalance = card.remainingBalance !== null || !deltaBalance.isZero();
    const currentBalance =
      card.remainingBalance === null
        ? new Prisma.Decimal(0)
        : new Prisma.Decimal(card.remainingBalance);
    const nextBalance = currentBalance.plus(deltaBalance);
    if (hasBalance && nextBalance.lt(0)) {
      throw new BadRequestException('会员卡余额不足');
    }

    await tx.memberCard.update({
      where: { id: card.id },
      data: {
        ...(nextQty !== null ? { remainingTimes: nextQty } : {}),
        ...(hasBalance ? { remainingBalance: nextBalance } : {}),
      },
    });

    return tx.entitlementLedger.create({
      data: {
        tenantId: input.tenantId,
        storeId: card.storeId ?? null,
        memberCardId: card.id,
        memberId: input.memberId,
        type: input.type,
        deltaQty: deltaQty === 0 ? null : deltaQty,
        deltaBalance: deltaBalance.isZero() ? null : deltaBalance,
        balanceQtyAfter: nextQty,
        balanceAmountAfter: hasBalance ? nextBalance : null,
        refType: input.refType,
        refId: input.refId,
        idempotencyKey: input.idempotencyKey,
        operatorType: input.operatorType,
        operatorId: input.operatorId,
        remark: input.remark,
      },
    });
  }

  /** 冻结会员卡：只对正常状态（status=1）；单次 1-30 天；年度累计 ≤ 60 天 */
  async freezeCard(tenantId: number, memberCardId: number, days: number, operatorId?: number) {
    if (!Number.isInteger(days) || days <= 0 || days > 30) {
      throw new BadRequestException('单次冻结天数需在 1-30 天之间');
    }

    return this.prisma.$transaction(async (tx) => {
      const card = await tx.memberCard.findFirst({ where: { id: memberCardId, tenantId } });
      if (!card) {
        throw new NotFoundException('会员卡不存在');
      }
      if (card.status !== 1) {
        throw new BadRequestException('只有正常状态的会员卡可以冻结');
      }
      if (card.frozenUntil && card.frozenUntil.getTime() > Date.now()) {
        throw new BadRequestException('会员卡已在冻结中');
      }
      if ((card.frozenDaysUsed ?? 0) + days > 60) {
        throw new BadRequestException('年度累计冻结天数不能超过 60 天');
      }

      const fromDate = new Date();
      const toDate = new Date(fromDate.getTime() + days * 24 * 3600 * 1000);

      await tx.memberCard.update({
        where: { id: card.id },
        data: { frozenUntil: toDate, frozenDaysUsed: (card.frozenDaysUsed ?? 0) + days },
      });
      await tx.cardFreezeLog.create({
        data: {
          tenantId,
          memberCardId: card.id,
          fromDate,
          toDate,
          days,
          operatorId: operatorId ?? null,
        },
      });

      return tx.entitlementLedger.create({
        data: {
          tenantId,
          storeId: card.storeId ?? null,
          memberCardId: card.id,
          memberId: card.userId,
          type: LedgerType.FREEZE,
          deltaQty: null,
          deltaBalance: null,
          balanceQtyAfter: card.remainingTimes,
          balanceAmountAfter: card.remainingBalance,
          operatorType: 'STAFF',
          operatorId: operatorId ?? null,
          remark: `冻结 ${days} 天`,
        },
      });
    });
  }

  /** 解冻：清 frozenUntil，有效期顺延剩余冻结时长 */
  async unfreezeCard(tenantId: number, memberCardId: number, operatorId?: number) {
    return this.prisma.$transaction(async (tx) => {
      const card = await tx.memberCard.findFirst({ where: { id: memberCardId, tenantId } });
      if (!card) {
        throw new NotFoundException('会员卡不存在');
      }
      if (!card.frozenUntil || card.frozenUntil.getTime() <= Date.now()) {
        throw new BadRequestException('会员卡未在冻结中');
      }

      const remainingMs = card.frozenUntil.getTime() - Date.now();
      const nextExpiredAt = card.expiredAt
        ? new Date(card.expiredAt.getTime() + remainingMs)
        : null;

      await tx.memberCard.update({
        where: { id: card.id },
        data: {
          frozenUntil: null,
          ...(nextExpiredAt ? { expiredAt: nextExpiredAt } : {}),
        },
      });

      return tx.entitlementLedger.create({
        data: {
          tenantId,
          storeId: card.storeId ?? null,
          memberCardId: card.id,
          memberId: card.userId,
          type: LedgerType.UNFREEZE,
          deltaQty: null,
          deltaBalance: null,
          balanceQtyAfter: card.remainingTimes,
          balanceAmountAfter: card.remainingBalance,
          operatorType: 'STAFF',
          operatorId: operatorId ?? null,
          remark: '解冻，有效期顺延',
        },
      });
    });
  }

  /** 续费：次卡加次数（RENEW 流水）；期限卡延长有效期（extendDays） */
  async renewCard(
    tenantId: number,
    memberCardId: number,
    opts: { addTimes?: number; extendDays?: number; idempotencyKey?: string },
    operatorId?: number,
  ) {
    const addTimes = opts.addTimes ?? 0;
    const extendDays = opts.extendDays ?? 0;
    if (addTimes <= 0 && extendDays <= 0) {
      throw new BadRequestException('续费需指定 addTimes 或 extendDays');
    }

    return this.prisma.$transaction(async (tx) => {
      const card = await tx.memberCard.findFirst({ where: { id: memberCardId, tenantId } });
      if (!card) {
        throw new NotFoundException('会员卡不存在');
      }

      const ledger = await this.applyInTransaction(tx, {
        tenantId,
        memberCardId: card.id,
        memberId: card.userId,
        type: LedgerType.RENEW,
        deltaQty: addTimes,
        idempotencyKey: opts.idempotencyKey,
        operatorType: 'STAFF',
        operatorId,
        remark: extendDays > 0 ? `续费 +${extendDays} 天` : `续费 +${addTimes} 次`,
      });

      if (extendDays > 0) {
        const base =
          card.expiredAt && card.expiredAt.getTime() > Date.now() ? card.expiredAt : new Date();
        await tx.memberCard.update({
          where: { id: card.id },
          data: { expiredAt: new Date(base.getTime() + extendDays * 24 * 3600 * 1000) },
        });
      }

      return ledger;
    });
  }
  /** 退卡：按 F-CARD-10 计算可退金额，状态置为已退（3），次数/余额归零，写 REFUND 流水 */
  async refundCard(tenantId: number, memberCardId: number, operatorId?: number, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const card = await tx.memberCard.findFirst({
        where: { id: memberCardId, tenantId },
        include: { template: true },
      });
      if (!card) {
        throw new NotFoundException('会员卡不存在');
      }
      if (card.status === 3) {
        throw new BadRequestException('会员卡已退卡');
      }
      if (card.frozenUntil && card.frozenUntil.getTime() > Date.now()) {
        throw new BadRequestException('冻结中的会员卡不能退卡');
      }

      const refundableAmount = calcCardRefund(card);

      const updated = await tx.memberCard.update({
        where: { id: card.id },
        data: {
          status: 3,
          refundedAt: new Date(),
          ...(card.remainingTimes !== null ? { remainingTimes: 0 } : {}),
          ...(card.remainingBalance !== null ? { remainingBalance: new Prisma.Decimal(0) } : {}),
        },
      });

      const balance = card.remainingBalance === null ? null : new Prisma.Decimal(card.remainingBalance);
      const ledger = await tx.entitlementLedger.create({
        data: {
          tenantId,
          storeId: card.storeId ?? null,
          memberCardId: card.id,
          memberId: card.userId,
          type: LedgerType.REFUND,
          deltaQty: card.remainingTimes !== null && card.remainingTimes !== 0 ? -card.remainingTimes : null,
          deltaBalance: balance !== null && !balance.isZero() ? balance.negated() : null,
          balanceQtyAfter: card.remainingTimes === null ? null : 0,
          balanceAmountAfter: balance === null ? null : new Prisma.Decimal(0),
          operatorType: 'STAFF',
          operatorId: operatorId ?? null,
          remark: reason ? `退卡：${reason}` : '退卡',
        },
      });

      return { refundableAmount, card: updated, ledger };
    });
  }
  /** 到期清零（定时任务）：过期超过宽限期（默认 15 天）的卡 → status=2，次数/余额清零并写 EXPIRE 流水 */
  async expireOverdueCards(now: Date = new Date(), graceDays = 15) {
    // 系统任务运行在请求上下文之外：以 isPlatform 身份执行（租户扩展放行），逐卡仍按 tenantId 过滤
    return runWithTenantContext({ isPlatform: true, role: 'SYSTEM' }, async () => {
      const deadline = new Date(now.getTime() - graceDays * 24 * 3600 * 1000);
      const cards = await this.prisma.memberCard.findMany({
        where: { expiredAt: { lt: deadline }, status: { not: 3 } },
      });

      let expired = 0;
      for (const card of cards) {
        await this.prisma.$transaction(async (tx) => {
          const qty = card.remainingTimes ?? 0;
          const bal = card.remainingBalance === null ? new Prisma.Decimal(0) : new Prisma.Decimal(card.remainingBalance);
          if (qty !== 0 || !bal.isZero()) {
            await this.applyInTransaction(tx, {
              tenantId: card.tenantId,
              memberCardId: card.id,
              memberId: card.userId,
              type: LedgerType.EXPIRE,
              deltaQty: -qty,
              deltaBalance: bal.negated(),
              idempotencyKey: `card-expire:${card.id}`,
              operatorType: 'SYSTEM',
              remark: '到期清零',
            });
          }
          await tx.memberCard.update({ where: { id: card.id }, data: { status: 2 } });
        });
        expired += 1;
      }

      return { expired };
    });
  }
}
