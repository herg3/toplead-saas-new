import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { LedgerType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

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
}
