import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LedgerType, Prisma } from '@prisma/client';
import { EntitlementService } from './entitlement.service';

describe('EntitlementService（手术 C：权益流水）', () => {
  const tx = {
    entitlementLedger: { findUnique: jest.fn(), create: jest.fn() },
    memberCard: { findFirst: jest.fn(), update: jest.fn() },
    cardFreezeLog: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(async (cb: any) => cb(tx)),
    memberCard: { findMany: jest.fn() },
  } as any;

  let service: EntitlementService;

  beforeEach(() => {
    jest.clearAllMocks();
    tx.entitlementLedger.findUnique.mockResolvedValue(undefined);
    service = new EntitlementService(prisma);
    tx.entitlementLedger.create.mockImplementation(async ({ data }: any) => ({
      id: 1,
      ...data,
    }));
    tx.memberCard.update.mockResolvedValue(undefined);
  });

  it('ISSUE：写流水并把卡次数更新为原值 + deltaQty', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: 0,
      remainingBalance: null,
      storeId: 3,
    });

    await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.ISSUE,
      deltaQty: 10,
      idempotencyKey: 'card-issue:9',
    });

    expect(tx.memberCard.update).toHaveBeenCalledWith({
      where: { id: 9 },
      data: { remainingTimes: 10 },
    });
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'ISSUE',
          deltaQty: 10,
          balanceQtyAfter: 10,
          idempotencyKey: 'card-issue:9',
          storeId: 3,
        }),
      }),
    );
  });

  it('幂等：同 idempotencyKey 已有流水 → 直接返回旧流水，不再改卡也不写新流水', async () => {
    const existing = { id: 5, type: 'ISSUE', idempotencyKey: 'k1' };
    tx.entitlementLedger.findUnique.mockResolvedValue(existing);

    const result = await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.ISSUE,
      deltaQty: 10,
      idempotencyKey: 'k1',
    });

    expect(result).toBe(existing);
    expect(tx.memberCard.update).not.toHaveBeenCalled();
    expect(tx.entitlementLedger.create).not.toHaveBeenCalled();
  });

  it('CONSUME：次数不足 → BadRequest，且不更新卡', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: 0,
      remainingBalance: null,
      storeId: 3,
    });

    await expect(
      service.apply({
        tenantId: 5,
        memberCardId: 9,
        memberId: 4,
        type: LedgerType.CONSUME,
        deltaQty: -1,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(tx.memberCard.update).not.toHaveBeenCalled();
    expect(tx.entitlementLedger.create).not.toHaveBeenCalled();
  });

  it('卡不存在（不属于当前租户）→ NotFound', async () => {
    tx.memberCard.findFirst.mockResolvedValue(null);

    await expect(
      service.apply({
        tenantId: 5,
        memberCardId: 9,
        memberId: 4,
        type: LedgerType.CONSUME,
        deltaQty: -1,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('储值卡扣余额：100 → 70，流水带 deltaBalance=-30', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: null,
      remainingBalance: new Prisma.Decimal(100),
      storeId: 3,
    });

    await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.CONSUME,
      deltaBalance: -30,
    });

    const updateArgs = tx.memberCard.update.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ id: 9 });
    expect(updateArgs.data.remainingBalance.toString()).toBe('70');

    const ledgerArgs = tx.entitlementLedger.create.mock.calls[0][0];
    expect(ledgerArgs.data.deltaBalance.toString()).toBe('-30');
    expect(ledgerArgs.data.balanceAmountAfter.toString()).toBe('70');
  });

  it('储值卡余额不足 → BadRequest', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: null,
      remainingBalance: new Prisma.Decimal(10),
      storeId: 3,
    });

    await expect(
      service.apply({
        tenantId: 5,
        memberCardId: 9,
        memberId: 4,
        type: LedgerType.CONSUME,
        deltaBalance: -30,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('期限卡（remainingTimes=null）：不动次数列，只写流水', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9,
      tenantId: 5,
      remainingTimes: null,
      remainingBalance: null,
      storeId: 3,
    });

    await service.apply({
      tenantId: 5,
      memberCardId: 9,
      memberId: 4,
      type: LedgerType.CONSUME,
      deltaQty: 0,
    });

    expect(tx.memberCard.update).toHaveBeenCalledWith({ where: { id: 9 }, data: {} });
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'CONSUME', balanceQtyAfter: null }),
      }),
    );
  });
  it('freezeCard：正常卡冻结 7 天 → 写 CardFreezeLog 与 FREEZE 流水', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, frozenUntil: null, frozenDaysUsed: 0,
      remainingTimes: 3, remainingBalance: null, storeId: 3,
    });

    await service.freezeCard(5, 9, 7, 11);

    expect(tx.memberCard.update).toHaveBeenCalledWith({
      where: { id: 9 },
      data: expect.objectContaining({ frozenDaysUsed: 7, frozenUntil: expect.any(Date) }),
    });
    expect(tx.cardFreezeLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenantId: 5, memberCardId: 9, days: 7, operatorId: 11 }),
      }),
    );
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ type: 'FREEZE', operatorId: 11 }) }),
    );
  });

  it('freezeCard：单次超过 30 天 / 年度累计超过 60 天 → BadRequest', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, frozenUntil: null, frozenDaysUsed: 0,
      remainingTimes: 3, remainingBalance: null, storeId: 3,
    });
    await expect(service.freezeCard(5, 9, 31, 11)).rejects.toThrow(BadRequestException);

    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, frozenUntil: null, frozenDaysUsed: 50,
      remainingTimes: 3, remainingBalance: null, storeId: 3,
    });
    await expect(service.freezeCard(5, 9, 20, 11)).rejects.toThrow(BadRequestException);
  });

  it('unfreezeCard：清 frozenUntil 并把剩余冻结时长顺延到 expiredAt', async () => {
    const future = new Date(Date.now() + 5 * 24 * 3600 * 1000);
    const expired = new Date(Date.now() + 10 * 24 * 3600 * 1000);
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, frozenUntil: future, frozenDaysUsed: 5,
      remainingTimes: 3, remainingBalance: null, storeId: 3, expiredAt: expired,
    });

    await service.unfreezeCard(5, 9, 11);

    const args = tx.memberCard.update.mock.calls[0][0];
    expect(args.data.frozenUntil).toBeNull();
    expect(args.data.expiredAt.getTime()).toBeGreaterThan(expired.getTime() + 4 * 24 * 3600 * 1000);
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ type: 'UNFREEZE' }) }),
    );
  });

  it('renewCard：次卡 addTimes=5 → RENEW 流水 + remainingTimes 增加', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, remainingTimes: 5, remainingBalance: null,
      storeId: 3, expiredAt: null, frozenUntil: null, frozenDaysUsed: 0,
    });

    await service.renewCard(5, 9, { addTimes: 5, idempotencyKey: 'renew:1' }, 11);

    expect(tx.memberCard.update).toHaveBeenCalledWith({ where: { id: 9 }, data: { remainingTimes: 10 } });
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'RENEW', deltaQty: 5, idempotencyKey: 'renew:1' }),
      }),
    );
  });

  it('renewCard：extendDays=30 → expiredAt 往后延 30 天', async () => {
    const oldExpired = new Date(Date.now() + 2 * 24 * 3600 * 1000);
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, remainingTimes: null, remainingBalance: null,
      storeId: 3, expiredAt: oldExpired, frozenUntil: null, frozenDaysUsed: 0,
    });

    await service.renewCard(5, 9, { extendDays: 30 }, 11);

    const calls = tx.memberCard.update.mock.calls.map((c: any[]) => c[0]);
    const extendCall = calls.find((c: any) => c.data && c.data.expiredAt);
    expect(extendCall).toBeTruthy();
    expect(extendCall.data.expiredAt.getTime() - oldExpired.getTime()).toBeGreaterThan(29 * 24 * 3600 * 1000);
  });

  it('renewCard：addTimes/extendDays 都没给 → BadRequest', async () => {
    await expect(service.renewCard(5, 9, {}, 11)).rejects.toThrow(BadRequestException);
  });
  it('refundCard：次卡按实付单价×剩余次数退，状态置 3、次数归零、写 REFUND 流水', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, remainingTimes: 7, saleAmount: new Prisma.Decimal(999),
      paidUnitPrice: null, remainingBalance: null, storeId: 3, frozenUntil: null,
      template: { type: 'TIMES', times: 10, days: null },
    });

    const result = await service.refundCard(5, 9, 11, '测试退卡');

    expect(result.refundableAmount.toString()).toBe('699.3');
    expect(tx.memberCard.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 9 },
        data: expect.objectContaining({ status: 3, remainingTimes: 0, refundedAt: expect.any(Date) }),
      }),
    );
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'REFUND', deltaQty: -7, remark: '退卡：测试退卡' }),
      }),
    );
  });

  it('refundCard：已退卡 / 冻结中的卡 → BadRequest', async () => {
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 3, remainingTimes: 0, template: { type: 'TIMES', times: 10 },
    });
    await expect(service.refundCard(5, 9, 11)).rejects.toThrow(BadRequestException);

    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, status: 1, remainingTimes: 3,
      frozenUntil: new Date(Date.now() + 86400000), template: { type: 'TIMES', times: 10 },
    });
    await expect(service.refundCard(5, 9, 11)).rejects.toThrow(BadRequestException);
  });
  it('expireOverdueCards：过期超宽限的卡清零次数、置 status=2 并写 EXPIRE 流水', async () => {
    prisma.memberCard.findMany.mockResolvedValue([
      { id: 9, tenantId: 5, userId: 4, remainingTimes: 3, remainingBalance: null },
    ]);
    tx.memberCard.findFirst.mockResolvedValue({
      id: 9, tenantId: 5, userId: 4, remainingTimes: 3, remainingBalance: null, storeId: 3,
    });

    const r = await service.expireOverdueCards(new Date('2027-01-01T00:00:00Z'), 15);

    expect(r.expired).toBe(1);
    expect(tx.memberCard.update).toHaveBeenCalledWith({ where: { id: 9 }, data: { status: 2 } });
    expect(tx.entitlementLedger.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'EXPIRE', deltaQty: -3, idempotencyKey: 'card-expire:9' }),
      }),
    );
  });

  it('expireOverdueCards：没有剩余权益的过期卡只置 status=2，不写流水', async () => {
    prisma.memberCard.findMany.mockResolvedValue([
      { id: 10, tenantId: 5, userId: 4, remainingTimes: 0, remainingBalance: null },
    ]);

    const r = await service.expireOverdueCards(new Date('2027-01-01T00:00:00Z'), 15);

    expect(r.expired).toBe(1);
    expect(tx.entitlementLedger.create).not.toHaveBeenCalled();
    expect(tx.memberCard.update).toHaveBeenCalledWith({ where: { id: 10 }, data: { status: 2 } });
  });
});
